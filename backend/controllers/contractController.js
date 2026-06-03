import Contract from '../models/Contract.js';
import { runContractAnalysisGraph } from '../services/agentService.js';
import { ingestDocumentToVectorStore } from '../services/ragService.js';
import { AuditLog } from '../models/Logs.js';
import { computeRiskScore, countRisksByLevel, needsAttention } from '../utils/riskScore.js';
import { buildRiskReportHtml } from '../utils/reportHtml.js';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const pdfParse = require('pdf-parse');

export const uploadContract = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const dataBuffer = req.file.buffer;
    const data = await pdfParse(dataBuffer);
    const textContent = (data.text || '').trim();

    if (!textContent || textContent.length < 50) {
      return res.status(400).json({
        message:
          'This PDF has little or no extractable text (it may be scanned as images). Upload a text-based or OCR-searchable PDF.',
      });
    }

    const contract = await Contract.create({
      user: req.user._id,
      title: req.body.title || req.file.originalname,
      filename: req.file.originalname,
      textContent,
      status: 'Uploaded'
    });

    await AuditLog.create({
      user: req.user._id,
      action: 'Upload Contract',
      details: `Uploaded ${req.file.originalname}`,
      ipAddress: req.ip,
      resourceId: contract._id
    });

    res.status(201).json(contract);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const listContracts = async (req, res) => {
  try {
    const contracts = await Contract.find({ user: req.user._id }).select('-textContent');
    res.json(contracts);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getContract = async (req, res) => {
  try {
    const contract = await Contract.findById(req.params.id).select('-textContent');
    if (!contract) {
      return res.status(404).json({ message: 'Contract not found' });
    }
    if (contract.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    res.json(contract);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getRiskStats = async (req, res) => {
  try {
    const filter = { user: req.user._id, status: 'Analyzed' };
    const contracts = await Contract.find(filter).select('title risks missingClauses riskScore status createdAt');

    const totals = { Critical: 0, High: 0, Medium: 0, Low: 0 };
    const attention = [];

    for (const c of contracts) {
      const counts = countRisksByLevel(c.risks);
      totals.Critical += counts.Critical;
      totals.High += counts.High;
      totals.Medium += counts.Medium;
      totals.Low += counts.Low;

      if (needsAttention(c)) {
        attention.push({
          _id: c._id,
          title: c.title,
          riskScore: c.riskScore ?? computeRiskScore(c.risks),
          criticalCount: counts.Critical,
          highCount: counts.High,
          missingCount: c.missingClauses?.length || 0,
        });
      }
    }

    attention.sort((a, b) => b.riskScore - a.riskScore);

    res.json({
      analyzedCount: contracts.length,
      riskTotals: totals,
      attentionContracts: attention.slice(0, 10),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const exportRiskReport = async (req, res) => {
  try {
    const contract = await Contract.findById(req.params.id);
    if (!contract) {
      return res.status(404).json({ message: 'Contract not found' });
    }
    if (contract.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    if (contract.status !== 'Analyzed') {
      return res.status(400).json({ message: 'Contract must be analyzed before exporting a report' });
    }

    const html = buildRiskReportHtml(contract);
    const safeName = (contract.title || 'contract').replace(/[^\w.-]+/g, '_').slice(0, 80);

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}-risk-report.html"`);
    res.send(html);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const analyzeContract = async (req, res) => {
  try {
    const contract = await Contract.findById(req.params.id);
    if (!contract) {
      return res.status(404).json({ message: 'Contract not found' });
    }

    if (contract.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const text = (contract.textContent || '').trim();
    if (!text || text.length < 50) {
      contract.status = 'Failed';
      await contract.save();
      return res.status(400).json({
        message:
          'Could not extract enough text from this PDF. Re-upload a text-based PDF or a searchable copy of the agreement.',
      });
    }

    contract.status = 'Processing';
    await contract.save();

    try {
      // 1. Ingest to Pinecone
      await ingestDocumentToVectorStore(text, contract._id);

      // 2. Run LangGraph Multi-Agent analysis
      const analysisResults = await runContractAnalysisGraph(text);

      contract.clauses = analysisResults.clauses || [];
      contract.risks = analysisResults.risks || [];
      contract.missingClauses = analysisResults.missingClauses || [];
      contract.summary = analysisResults.summary || '';
      contract.riskScore = computeRiskScore(contract.risks);
      contract.status = 'Analyzed';
      await contract.save();

      await AuditLog.create({
        user: req.user._id,
        action: 'Analyze Contract',
        details: `Analyzed ${contract.title}`,
        ipAddress: req.ip,
        resourceId: contract._id
      });

      res.json(contract);
    } catch (analysisError) {
      // Handle rate limit gracefully
      if (analysisError.message?.includes('rate_limit_exceeded')) {
        contract.status = 'Failed';
        await contract.save();
        return res.status(429).json({ 
          message: 'API rate limit reached. Please wait a few moments and try again. Consider upgrading your Groq plan for higher limits.',
          retryAfter: 10,
          error: 'RATE_LIMIT_EXCEEDED'
        });
      }
      throw analysisError;
    }
  } catch (error) {
    console.error(error);
    const contract = await Contract.findById(req.params.id);
    if (contract) {
      contract.status = 'Failed';
      await contract.save();
    }
    res.status(500).json({ message: error.message });
  }
};
