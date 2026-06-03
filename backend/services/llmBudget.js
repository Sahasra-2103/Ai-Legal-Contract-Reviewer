/** Groq on-demand TPM per request is often ~6000 tokens; ~4 chars/token is a safe estimate. */
export const CHARS_PER_TOKEN_ESTIMATE = 4;
export const GROQ_MAX_REQUEST_TOKENS =
  Number(process.env.GROQ_MAX_REQUEST_TOKENS) || 5500;
export const GROQ_MAX_INPUT_CHARS =
  Number(process.env.GROQ_MAX_INPUT_CHARS) ||
  GROQ_MAX_REQUEST_TOKENS * CHARS_PER_TOKEN_ESTIMATE - 2000;

export const DOC_CHUNK_CHARS = Number(process.env.GROQ_CHUNK_CHARS) || 2800;
export const DOC_CHUNK_OVERLAP = Number(process.env.GROQ_CHUNK_OVERLAP) || 300;
export const MAX_EXTRACT_CHUNKS = Number(process.env.GROQ_MAX_EXTRACT_CHUNKS) || 4;

export const truncateText = (text, maxLen) => {
  if (!text || typeof text !== "string") return "";
  const trimmed = text.trim();
  if (trimmed.length <= maxLen) return trimmed;
  return trimmed.slice(0, maxLen) + "\n[...truncated]";
};

export const estimateTokens = (text) =>
  Math.ceil((text || "").length / CHARS_PER_TOKEN_ESTIMATE);

/** Split long contracts into overlapping chunks for separate LLM calls. */
export const chunkDocument = (
  text,
  chunkSize = DOC_CHUNK_CHARS,
  overlap = DOC_CHUNK_OVERLAP
) => {
  const trimmed = (text || "").trim();
  if (!trimmed) return [];
  if (trimmed.length <= chunkSize) return [trimmed];

  const chunks = [];
  let start = 0;
  while (start < trimmed.length && chunks.length < MAX_EXTRACT_CHUNKS) {
    chunks.push(trimmed.slice(start, start + chunkSize));
    if (start + chunkSize >= trimmed.length) break;
    start += chunkSize - overlap;
  }
  return chunks;
};

/** Keep prompts under Groq per-request limits by trimming the document section. */
export const fitPromptToBudget = (prefix, documentBody, suffix = "", maxChars = GROQ_MAX_INPUT_CHARS) => {
  const fixedLen = prefix.length + suffix.length + 64;
  const docBudget = Math.max(800, maxChars - fixedLen);
  const doc = truncateText(documentBody, docBudget);
  return `${prefix}${doc}${suffix}`;
};

export const compactClausesForPrompt = (clauses = [], textLimit = 180) =>
  clauses.map((c) => ({
    type: c.type,
    text: truncateText(c.text || "", textLimit),
    confidence: c.confidence,
  }));

export const compactRisksForPrompt = (risks = []) =>
  risks.map((r) => ({
    level: r.level,
    clause: r.clause,
    reason: truncateText(r.reason || "", 120),
    recommendation: truncateText(r.recommendation || "", 120),
  }));

export const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const GROQ_INTER_CALL_DELAY_MS =
  Number(process.env.GROQ_INTER_CALL_DELAY_MS) || 400;
