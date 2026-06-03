const LEVEL_WEIGHT = { Critical: 25, High: 15, Medium: 8, Low: 3 };

/** Higher score = more risk exposure (0–100). */
export const computeRiskScore = (risks = []) => {
  if (!risks?.length) return 0;
  const raw = risks.reduce((sum, r) => sum + (LEVEL_WEIGHT[r.level] || 5), 0);
  return Math.min(100, raw);
};

export const countRisksByLevel = (risks = []) => {
  const counts = { Critical: 0, High: 0, Medium: 0, Low: 0 };
  for (const r of risks) {
    if (counts[r.level] !== undefined) counts[r.level]++;
  }
  return counts;
};

export const needsAttention = (contract) => {
  if (contract.status !== 'Analyzed') return false;
  const risks = contract.risks || [];
  if (risks.some((r) => r.level === 'Critical' || r.level === 'High')) return true;
  return (contract.missingClauses?.length || 0) >= 6;
};
