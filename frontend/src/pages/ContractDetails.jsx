import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api from '../api/axios';
import {
  AlertTriangle,
  CheckCircle,
  Search,
  Send,
  RefreshCw,
  FileText,
  Download,
  List,
  ChevronLeft,
} from 'lucide-react';
import { motion } from 'framer-motion';
import {
  findClauseByTopic,
  getRiskLabel,
  getRiskScore,
  riskCardClass,
  riskBadgeClass,
  statusBadge,
} from '../utils/risk';
import LoadingSpinner from '../components/LoadingSpinner';

const ContractDetails = () => {
  const { id } = useParams();
  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState([]);
  const [isChatting, setIsChatting] = useState(false);
  const [isReanalyzing, setIsReanalyzing] = useState(false);

  const { data: contract, isLoading, refetch } = useQuery({
    queryKey: ['contract', id],
    queryFn: async () => {
      const { data } = await api.get(`/contracts/${id}`);
      return data;
    },
    refetchInterval: (data) => (data?.status === 'Processing' ? 3000 : false),
  });

  const handleExportReport = async () => {
    try {
      const { data } = await api.get(`/contracts/${id}/report`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([data], { type: 'text/html' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${contract?.title || 'contract'}-risk-report.html`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      alert(error.response?.data?.message || 'Could not download report.');
    }
  };

  const handleReanalyze = async () => {
    setIsReanalyzing(true);
    try {
      await api.post(`/contracts/analyze/${id}`);
      await refetch();
    } catch (error) {
      alert(error.response?.data?.message || 'Re-analysis failed. Please try again.');
    } finally {
      setIsReanalyzing(false);
    }
  };

  const handleChat = async (e) => {
    e.preventDefault();
    if (!chatInput) return;

    const userMsg = chatInput;
    setChatInput('');
    setChatHistory((prev) => [...prev, { role: 'user', content: userMsg }]);
    setIsChatting(true);

    try {
      const { data } = await api.post('/rag/query', { question: userMsg, contractId: id });
      setChatHistory((prev) => [
        ...prev,
        {
          role: 'bot',
          content: data.answer,
          source: data.sourceContext,
          confidence: data.confidenceScore,
        },
      ]);
    } catch {
      setChatHistory((prev) => [...prev, { role: 'bot', content: "Sorry, I couldn't process that request." }]);
    } finally {
      setIsChatting(false);
    }
  };

  if (isLoading) return <LoadingSpinner label="Loading contract analysis..." />;
  if (!contract) return <p className="text-muted" style={{ textAlign: 'center', marginTop: '5rem' }}>Contract not found</p>;

  const riskScore = getRiskScore(contract);
  const riskLabel = getRiskLabel(riskScore);
  const scoreColor = riskScore >= 60 ? '#f43f5e' : riskScore >= 35 ? '#f59e0b' : '#14b8a6';

  const keyTerms = [
    { label: 'Termination', clause: findClauseByTopic(contract.clauses, ['termination']) },
    { label: 'Renewal', clause: findClauseByTopic(contract.clauses, ['renewal']) },
    {
      label: 'Payment / Commission',
      clause: findClauseByTopic(contract.clauses, ['payment', 'commission', 'compensation']),
    },
    {
      label: 'Liability / Penalties',
      clause: findClauseByTopic(contract.clauses, ['liability', 'penalt', 'indemn']),
    },
  ].filter((t) => t.clause);

  return (
    <div className="animate-in">
      <Link to="/dashboard" className="back-link">
        <ChevronLeft size={16} /> Back to dashboard
      </Link>

      <div className="contract-layout">
        <div className="contract-main">
          <div className="glass-panel contract-header">
            <div className="contract-header__row">
              <div>
                <h1 className="contract-header__title">{contract.title}</h1>
                <p className="contract-header__meta">
                  <FileText size={16} />
                  {contract.filename}
                </p>
              </div>
              <div className="contract-header__actions">
                <span className={statusBadge(contract.status)}>
                  {(contract.status === 'Processing' || isReanalyzing) && (
                    <RefreshCw size={12} className="icon-spin" style={{ marginRight: 4, verticalAlign: 'middle' }} />
                  )}
                  {isReanalyzing ? 'Processing' : contract.status}
                </span>
                {(contract.status === 'Analyzed' || contract.status === 'Failed' || contract.status === 'Uploaded') && (
                  <button
                    type="button"
                    onClick={handleReanalyze}
                    disabled={isReanalyzing || contract.status === 'Processing'}
                    className="btn-secondary"
                  >
                    Re-analyze
                  </button>
                )}
                {contract.status === 'Analyzed' && (
                  <button type="button" onClick={handleExportReport} className="btn-secondary">
                    <Download size={14} />
                    Export
                  </button>
                )}
              </div>
            </div>
          </div>

          {contract.status === 'Analyzed' && (
            <>
              <div className="glass-panel panel-padded">
                <div className="score-panel">
                  <div
                    className="score-ring"
                    style={{
                      background: `conic-gradient(from 180deg, ${scoreColor} ${riskScore}%, rgba(255,255,255,0.06) 0)`,
                    }}
                  >
                    <div className="score-ring-inner">
                      <span className="score-ring__value">{riskScore}</span>
                      <span className="score-ring__max">/ 100</span>
                    </div>
                  </div>
                  <div>
                    <p className="text-sm text-muted">Risk exposure</p>
                    <p className={`${riskLabel.className}`} style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', fontWeight: 600, marginTop: '0.25rem' }}>
                      {riskLabel.text}
                    </p>
                    <div className="score-badges">
                      {['Critical', 'High', 'Medium', 'Low'].map((level) => {
                        const count = contract.risks?.filter((r) => r.level === level).length || 0;
                        return (
                          <span key={level} className="badge badge-neutral">
                            {level}: {count}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              <div className="glass-panel panel-padded">
                <h2 className="section-title">Executive summary</h2>
                <p className="summary-text">{contract.summary}</p>
              </div>

              <div className="glass-panel panel-padded">
                <h2 className="section-title">
                  <AlertTriangle className="icon-warning" />
                  Risk analysis
                </h2>
                {contract.risks?.length > 0 ? (
                  <div>
                    {contract.risks.map((risk, idx) => (
                      <motion.div
                        key={idx}
                        initial={{ opacity: 0, x: -12 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.06 }}
                        className={riskCardClass(risk.level)}
                      >
                        <div className="risk-card__head">
                          <h3 className="risk-card__title">{risk.clause}</h3>
                          <span className={riskBadgeClass(risk.level)}>{risk.level}</span>
                        </div>
                        <p className="risk-card__reason">{risk.reason}</p>
                        <div className="risk-card__rec">
                          <strong>Recommendation: </strong>
                          {risk.recommendation}
                        </div>
                      </motion.div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted">No significant risks identified.</p>
                )}
              </div>

              <div className="glass-panel panel-padded">
                <h2 className="section-title">
                  <CheckCircle className="icon-secondary" />
                  Missing clauses
                </h2>
                <ul className="clause-gap-grid" style={{ listStyle: 'none' }}>
                  {contract.missingClauses?.length > 0 ? (
                    contract.missingClauses.map((c, i) => (
                      <li key={i} className="clause-gap-item">
                        {c}
                      </li>
                    ))
                  ) : (
                    <li className="clause-gap-item">No critical gaps detected.</li>
                  )}
                </ul>
              </div>

              {keyTerms.length > 0 && (
                <div className="glass-panel panel-padded">
                  <h2 className="section-title">Key terms</h2>
                  <div className="grid-2">
                    {keyTerms.map(({ label, clause }) => (
                      <div key={label} className="key-term-card">
                        <h3>{label}</h3>
                        <p>{clause.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {contract.clauses?.length > 0 && (
                <div className="glass-panel panel-padded">
                  <h2 className="section-title">
                    <List className="icon-primary" />
                    Extracted clauses ({contract.clauses.length})
                  </h2>
                  <div className="clause-scroll">
                    {contract.clauses.map((clause, idx) => (
                      <div key={idx} className="clause-item">
                        <p className="clause-item__type">{clause.type}</p>
                        <p className="clause-item__text">{clause.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="glass-panel chat-panel">
          <div className="chat-header">
            <div className="chat-header__icon">
              <Search size={18} />
            </div>
            <div>
              <p className="chat-header__title">AI Assistant</p>
              <p className="text-xs text-muted">Ask about this contract</p>
            </div>
          </div>

          <div className="chat-messages">
            <div className="chat-bubble chat-bubble--bot">
              Hi! Ask me anything about <strong>{contract.title}</strong> — liability, termination, missing terms, and more.
            </div>

            {chatHistory.map((msg, i) => (
              <div
                key={i}
                className={`chat-bubble ${msg.role === 'user' ? 'chat-bubble--user' : 'chat-bubble--bot'}`}
              >
                <p style={{ whiteSpace: 'pre-wrap' }}>{msg.content}</p>
                {msg.source && (
                  <div className="chat-bubble__source">
                    <p>
                      <strong className="text-primary">Source</strong> ({msg.confidence})
                    </p>
                    <p style={{ fontStyle: 'italic', marginTop: '0.25rem' }}>&ldquo;{msg.source}&rdquo;</p>
                  </div>
                )}
              </div>
            ))}

            {isChatting && (
              <div className="chat-typing">
                <span />
                <span />
                <span />
              </div>
            )}
          </div>

          <div className="chat-input-wrap">
            <form onSubmit={handleChat}>
              <input
                type="text"
                className="input-field"
                placeholder="What is the liability cap?"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                disabled={isChatting || contract.status !== 'Analyzed'}
              />
              <button type="submit" className="chat-send" disabled={!chatInput || isChatting}>
                <Send size={20} />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ContractDetails;
