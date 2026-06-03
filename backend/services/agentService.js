import { ChatGroq } from "@langchain/groq";
import { StateGraph, END, Annotation } from "@langchain/langgraph";
import { SystemMetrics } from "../models/Logs.js";
import { langSmithRunConfig } from "../config/langsmith.js";
import {
  chunkDocument,
  compactClausesForPrompt,
  compactRisksForPrompt,
  delay,
  fitPromptToBudget,
  GROQ_INTER_CALL_DELAY_MS,
  GROQ_MAX_INPUT_CHARS,
  truncateText,
} from "./llmBudget.js";

const GROQ_MODEL = process.env.GROQ_MODEL || "llama-3.1-8b-instant";
const GROQ_MAX_OUTPUT_TOKENS = Number(process.env.GROQ_MAX_OUTPUT_TOKENS) || 1200;

const STANDARD_CLAUSE_TYPES = [
  "Confidentiality",
  "Liability",
  "Termination",
  "Renewal",
  "Arbitration",
  "Payment Terms",
  "Intellectual Property",
  "Indemnification",
  "Governing Law",
  "Assignment",
  "Commission / Compensation",
  "Relationship of Parties",
  "Trademarks / Brand Usage",
  "Territory / Exclusivity",
];

const getGroqClient = () =>
  new ChatGroq({
    apiKey: process.env.GROK_API_KEY,
    model: GROQ_MODEL,
    temperature: 0.1,
    maxRetries: 1,
  });

/** Strip fences and pull the first JSON object from LLM output. */
export const parseJsonFromLlm = (text) => {
  if (!text || typeof text !== "string") return null;

  const cleaned = text.replace(/```json\s*/gi, "").replace(/```/g, "").trim();

  const tryParse = (candidate) => {
    try {
      return JSON.parse(candidate);
    } catch {
      return null;
    }
  };

  let parsed = tryParse(cleaned);
  if (parsed) return parsed;

  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start >= 0 && end > start) {
    parsed = tryParse(cleaned.slice(start, end + 1));
    if (parsed) return parsed;
  }

  return null;
};

const isPayloadTooLarge = (message = "") =>
  /413|too large|tokens per minute|rate_limit_exceeded/i.test(message);

const invokeWithRouting = async (
  prompt,
  systemMessage = "",
  {
    jsonMode = false,
    maxOutputTokens = GROQ_MAX_OUTPUT_TOKENS,
    runName = "groq-contract-call",
    retryCount = 0,
  } = {}
) => {
  const startTime = Date.now();
  let success = true;
  let responseText = "";

  try {
    const groq = getGroqClient();
    const result = await groq.invoke(
      [
        ["system", systemMessage],
        ["user", prompt],
      ],
      {
        ...langSmithRunConfig(runName, {
          model: GROQ_MODEL,
          jsonMode,
        }),
        ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
        max_tokens: maxOutputTokens,
      }
    );
    responseText =
      typeof result.content === "string"
        ? result.content
        : JSON.stringify(result.content);
  } catch (error) {
    success = false;
    // Handle rate limit with exponential backoff
    if (error.message?.includes("rate_limit_exceeded") && retryCount < 3) {
      const waitTime = Math.min(1000 * Math.pow(2, retryCount), 10000);
      console.warn(`[agentService] Rate limited. Retrying in ${waitTime}ms (attempt ${retryCount + 1}/3)`);
      await delay(waitTime);
      return invokeWithRouting(prompt, systemMessage, {
        jsonMode,
        maxOutputTokens,
        runName,
        retryCount: retryCount + 1,
      });
    }
    throw error;
  } finally {
    const latency = Date.now() - startTime;
    SystemMetrics.create({
      model: "groq",
      latency,
      success,
      routeFallback: false,
    }).catch((e) => console.error(e));
  }

  return responseText;
};

/** Call Groq with JSON mode; shrinks prompt and retries on token-limit errors. */
const invokeStructuredJson = async (prompt, systemMessage, { shrinkSteps = 2 } = {}) => {
  const baseSystem =
    systemMessage + " Reply with one valid JSON object only. No markdown.";

  let currentPrompt = prompt;

  for (let attempt = 0; attempt <= shrinkSteps; attempt++) {
    if (attempt > 0) {
      await delay(GROQ_INTER_CALL_DELAY_MS);
      const shrinkRatio = 0.55 ** attempt;
      const maxLen = Math.max(
        600,
        Math.floor(currentPrompt.length * shrinkRatio)
      );
      currentPrompt = truncateText(currentPrompt, maxLen);
      console.warn(
        `[agentService] Shrinking prompt (attempt ${attempt + 1}, ~${maxLen} chars)`
      );
    }

    try {
      const raw = await invokeWithRouting(currentPrompt, baseSystem, {
        jsonMode: true,
        runName: "structured-json-analysis",
      });
      const parsed = parseJsonFromLlm(raw);
      if (parsed) return parsed;

      console.warn(
        `[agentService] JSON parse failed (attempt ${attempt + 1}):`,
        raw?.slice(0, 80)
      );
    } catch (error) {
      if (isPayloadTooLarge(error.message) && attempt < shrinkSteps) {
        console.warn("[agentService] Groq token limit hit, retrying with smaller prompt");
        continue;
      }
      throw new Error("Groq analysis failed: " + error.message);
    }
  }

  return null;
};

const normalizeClauseType = (type = "") =>
  type.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const deriveMissingClauses = (clauses = []) => {
  const found = new Set(
    clauses.map((c) => normalizeClauseType(c.type)).filter(Boolean)
  );

  return STANDARD_CLAUSE_TYPES.filter((standard) => {
    const key = normalizeClauseType(standard);
    const keyToken = key.split(" ")[0];
    const isPresent = [...found].some(
      (f) => f.includes(keyToken) || key.includes(f.split(" ")[0])
    );
    return !isPresent;
  });
};

const mergeClauses = (existing, incoming) => {
  const byType = new Map();
  for (const clause of [...existing, ...incoming]) {
    if (!clause?.type) continue;
    const key = normalizeClauseType(clause.type);
    const prev = byType.get(key);
    if (!prev || (clause.text?.length || 0) > (prev.text?.length || 0)) {
      byType.set(key, {
        type: clause.type,
        text: truncateText(clause.text || "", 500),
        confidence: clause.confidence ?? 0.8,
        source: truncateText(clause.source || "", 120),
      });
    }
  }
  return [...byType.values()];
};

const EXTRACT_JSON_SCHEMA = `{"clauses":[{"type":"name","text":"excerpt","confidence":0.9,"source":"section"}]}`;

const extractFromChunk = async (chunk, chunkIndex, totalChunks) => {
  const prefix = `Extract contract clauses from part ${chunkIndex + 1}/${totalChunks}. Return JSON: ${EXTRACT_JSON_SCHEMA}\n\nText:\n`;
  const prompt = fitPromptToBudget(prefix, chunk, "", GROQ_MAX_INPUT_CHARS);

  const parsed = await invokeStructuredJson(
    prompt,
    "Legal clause extractor."
  );
  return Array.isArray(parsed?.clauses) ? parsed.clauses : [];
};

// Agent nodes
const parseDocument = async (state) => {
  const text = state.textContent?.trim() || "";
  if (!text) {
    console.warn("[agentService] Document has no extractable text content.");
  }
  return { textContent: text };
};

const extractClauses = async (state) => {
  const text = state.textContent?.trim() || "";
  if (!text) return { clauses: [] };

  const chunks = chunkDocument(text);
  let allClauses = [];

  for (let i = 0; i < chunks.length; i++) {
    if (i > 0) await delay(GROQ_INTER_CALL_DELAY_MS);
    const chunkClauses = await extractFromChunk(chunks[i], i, chunks.length);
    allClauses = mergeClauses(allClauses, chunkClauses);
  }

  return { clauses: allClauses };
};

const analyzeRisks = async (state) => {
  const clauses = state.clauses || [];
  const compact =
    clauses.length > 0
      ? compactClausesForPrompt(clauses, 160)
      : [{ type: "General", text: truncateText(state.textContent, 1200) }];

  const prefix = `Analyze contract risks. Return JSON: {"risks":[{"level":"Low|Medium|High|Critical","clause":"topic","reason":"brief","impact":"brief","recommendation":"brief","confidence":0.8,"source":"cite"}]}. List 2-6 concrete risks.\n\nClauses:\n`;
  const body = JSON.stringify(compact);
  const prompt = fitPromptToBudget(prefix, body, "", GROQ_MAX_INPUT_CHARS);

  const parsed = await invokeStructuredJson(prompt, "Contract risk analyst.");
  const risks = Array.isArray(parsed?.risks) ? parsed.risks : [];
  return { risks };
};

const checkCompliance = async (state) => {
  const clauses = state.clauses || [];
  const ruleBasedMissing = deriveMissingClauses(clauses);

  if (ruleBasedMissing.length > 0) {
    return { missingClauses: ruleBasedMissing };
  }

  const foundTypes = clauses.map((c) => c.type);
  const prefix = `Which standard clauses are missing? Expected: ${STANDARD_CLAUSE_TYPES.slice(0, 10).join(", ")}. Found: ${JSON.stringify(foundTypes)}. Return JSON: {"missingClauses":["..."]}\n`;
  const prompt = fitPromptToBudget(prefix, "", "", 4000);

  const parsed = await invokeStructuredJson(
    prompt,
    "Compliance checker."
  );
  const missingClauses = Array.isArray(parsed?.missingClauses)
    ? parsed.missingClauses.filter(Boolean)
    : [];

  return { missingClauses: missingClauses.length ? missingClauses : ruleBasedMissing };
};

const generateReport = async (state) => {
  const findings = {
    clauseCount: state.clauses?.length || 0,
    clauseTypes: (state.clauses || []).map((c) => c.type),
    risks: compactRisksForPrompt(state.risks || []),
    missingClauses: (state.missingClauses || []).slice(0, 15),
  };

  const prefix =
    "Write a 2-3 paragraph executive summary for stakeholders using these findings. Be specific; do not say the document is blank.\n\nFindings:\n";
  const body = JSON.stringify(findings);
  const prompt = fitPromptToBudget(prefix, body, "", GROQ_MAX_INPUT_CHARS);

  await delay(GROQ_INTER_CALL_DELAY_MS);

  try {
    const response = await invokeWithRouting(
      prompt,
      "Executive legal assistant.",
      { jsonMode: false, maxOutputTokens: 900, runName: "executive-summary" }
    );
    return {
      summary:
        response?.trim() ||
        "Analysis completed. Review risks and missing clauses below.",
    };
  } catch (error) {
    if (!isPayloadTooLarge(error.message)) throw error;

    const fallback = `Contract review: ${findings.clauseCount} clauses identified (${findings.clauseTypes.join(", ")}). ${findings.risks.length} risk(s) flagged. Missing or weak areas: ${findings.missingClauses.join(", ") || "none listed"}.`;
    return { summary: fallback };
  }
};

const ContractAnalysisState = Annotation.Root({
  textContent: Annotation,
  clauses: Annotation,
  risks: Annotation,
  missingClauses: Annotation,
  summary: Annotation,
});

export const runContractAnalysisGraph = async (textContent) => {
  const workflow = new StateGraph(ContractAnalysisState)
    .addNode("parse", parseDocument)
    .addNode("extract", extractClauses)
    .addNode("analyze", analyzeRisks)
    .addNode("compliance", checkCompliance)
    .addNode("report", generateReport)
    .addEdge("parse", "extract")
    .addEdge("extract", "analyze")
    .addEdge("analyze", "compliance")
    .addEdge("compliance", "report")
    .addEdge("report", END);

  workflow.setEntryPoint("parse");

  const app = workflow.compile();
  const finalState = await app.invoke(
    { textContent: textContent || "" },
    langSmithRunConfig("contract-analysis-graph", {
      textLength: textContent?.length || 0,
    })
  );
  return finalState;
};
