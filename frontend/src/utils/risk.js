const LEVEL_WEIGHT = { Critical: 25, High: 15, Medium: 8, Low: 3 };

export const computeRiskScore = (risks = []) => {
  if (!risks?.length) return 0;
  const raw = risks.reduce((sum, r) => sum + (LEVEL_WEIGHT[r.level] || 5), 0);
  return Math.min(100, raw);
};

export const getRiskScore = (contract) =>
  contract?.riskScore ?? computeRiskScore(contract?.risks);

export const getRiskLabel = (score) => {
  if (score >= 60) return { text: 'High exposure', className: 'risk-label--high' };
  if (score >= 35) return { text: 'Moderate exposure', className: 'risk-label--moderate' };
  if (score > 0) return { text: 'Low exposure', className: 'risk-label--low' };
  return { text: 'Minimal exposure', className: 'risk-label--minimal' };
};

export const findClauseByTopic = (clauses = [], keywords = []) =>
  clauses.find((c) =>
    keywords.some((k) => c.type?.toLowerCase().includes(k.toLowerCase()))
  );

export const riskCardClass = (level) => {
  if (level === 'Critical') return 'risk-card risk-card--critical';
  if (level === 'High') return 'risk-card risk-card--high';
  if (level === 'Medium') return 'risk-card risk-card--medium';
  return 'risk-card risk-card--low';
};

export const riskBadgeClass = (level) => {
  if (level === 'Critical' || level === 'High') return 'badge badge-danger';
  if (level === 'Medium') return 'badge badge-warning';
  return 'badge badge-success';
};

export const statusBadge = (status) => {
  const map = {
    Analyzed: 'badge badge-success',
    Processing: 'badge badge-warning',
    Failed: 'badge badge-danger',
    Uploaded: 'badge badge-neutral',
  };
  return map[status] || 'badge badge-neutral';
};

export const flagCardClass = (label) => {
  const map = {
    Critical: 'flag-card flag-card--critical glass-panel',
    High: 'flag-card flag-card--high glass-panel',
    Medium: 'flag-card flag-card--medium glass-panel',
    Low: 'flag-card flag-card--low glass-panel',
  };
  return map[label] || 'flag-card glass-panel';
};
