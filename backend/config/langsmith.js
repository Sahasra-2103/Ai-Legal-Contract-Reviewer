export const configureLangSmith = () => {
  const normalizeBooleanEnv = (key) => {
    if (process.env[key]) {
      process.env[key] = process.env[key].trim().toLowerCase();
    }
  };

  normalizeBooleanEnv('LANGSMITH_TRACING');
  normalizeBooleanEnv('LANGSMITH_TRACING_V2');
  normalizeBooleanEnv('LANGCHAIN_TRACING_V2');

  if (process.env.LANGSMITH_TRACING && !process.env.LANGSMITH_TRACING_V2) {
    process.env.LANGSMITH_TRACING_V2 = process.env.LANGSMITH_TRACING;
  }

  if (process.env.LANGCHAIN_TRACING_V2 && !process.env.LANGSMITH_TRACING_V2) {
    process.env.LANGSMITH_TRACING_V2 = process.env.LANGCHAIN_TRACING_V2;
  }

  if (process.env.LANGSMITH_API_KEY && !process.env.LANGCHAIN_API_KEY) {
    process.env.LANGCHAIN_API_KEY = process.env.LANGSMITH_API_KEY;
  }

  if (process.env.LANGSMITH_PROJECT && !process.env.LANGCHAIN_PROJECT) {
    process.env.LANGCHAIN_PROJECT = process.env.LANGSMITH_PROJECT;
  }

  if (!process.env.LANGSMITH_ENDPOINT) {
    process.env.LANGSMITH_ENDPOINT = 'https://api.smith.langchain.com';
  }
};

export const tracingEnabled = () =>
  ['LANGSMITH_TRACING_V2', 'LANGCHAIN_TRACING_V2', 'LANGSMITH_TRACING'].some(
    (key) => process.env[key] === 'true'
  );

export const langSmithRunConfig = (runName, metadata = {}) => ({
  runName,
  tags: ['contract-risk-analyzer'],
  metadata: {
    project: process.env.LANGSMITH_PROJECT || process.env.LANGCHAIN_PROJECT,
    ...metadata,
  },
  tracingEnabled: tracingEnabled(),
});
