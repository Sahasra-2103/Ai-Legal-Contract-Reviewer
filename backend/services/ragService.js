import { Pinecone } from '@pinecone-database/pinecone';
import { Embeddings } from '@langchain/core/embeddings';
import { Document } from '@langchain/core/documents';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { PineconeStore } from '@langchain/pinecone';
import { ChatGroq } from "@langchain/groq";
import { PromptTemplate } from '@langchain/core/prompts';
import { StringOutputParser } from '@langchain/core/output_parsers';
import { RunnableSequence } from '@langchain/core/runnables';
import { langSmithRunConfig } from '../config/langsmith.js';

const formatDocumentsAsString = (documents) => {
  return documents.map((doc) => doc.pageContent).join("\n\n");
};

const getPineconeIndex = () => {
  const pc = new Pinecone({
    apiKey: process.env.PINECONE_API_KEY,
  });
  return pc.Index(process.env.PINECONE_INDEX || 'contract-intel');
};

class CustomPineconeEmbeddings extends Embeddings {
  constructor(options = {}) {
    super(options);
    this.model = options.model || 'multilingual-e5-large';
    this.pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });
  }

  async embedDocuments(texts) {
    const res = await this.pc.inference.embed({
      model: this.model,
      inputs: texts,
      parameters: { inputType: 'passage', truncate: 'END' }
    });
    return res.data.map(d => d.values);
  }

  async embedQuery(text) {
    const res = await this.pc.inference.embed({
      model: this.model,
      inputs: [text],
      parameters: { inputType: 'query', truncate: 'END' }
    });
    return res.data[0].values;
  }
}

const getEmbeddings = () => {
  return new CustomPineconeEmbeddings();
};

export const ingestDocumentToVectorStore = async (textContent, contractId) => {
  try {
    const textSplitter = new RecursiveCharacterTextSplitter({
      chunkSize: 1000,
      chunkOverlap: 200,
    });
    
    const docs = await textSplitter.createDocuments(
      [textContent],
      [{ contractId: contractId.toString() }]
    );
    
    const pineconeIndex = getPineconeIndex();
    
    const originalNamespace = pineconeIndex.namespace.bind(pineconeIndex);
    pineconeIndex.namespace = (ns) => {
      const namespaceObj = originalNamespace(ns);
      const originalUpsert = namespaceObj.upsert.bind(namespaceObj);
      namespaceObj.upsert = (options) => {
        if (Array.isArray(options)) {
          return originalUpsert({ records: options });
        }
        return originalUpsert(options);
      };
      return namespaceObj;
    };
    
    await PineconeStore.fromDocuments(docs, getEmbeddings(), {
      pineconeIndex,
      maxConcurrency: 5,
    });
    
    return true;
  } catch (error) {
    console.error('Vector ingestion failed:', error);
    return false;
  }
};

export const queryRAG = async (question, contractId = null) => {
  const pineconeIndex = getPineconeIndex();
  
  const vectorStore = await PineconeStore.fromExistingIndex(getEmbeddings(), {
    pineconeIndex,
    filter: contractId ? { contractId: contractId.toString() } : undefined
  });
  
  const retriever = vectorStore.asRetriever(4);
  
  const prompt = PromptTemplate.fromTemplate(`
    Use the following pieces of context to answer the question at the end.
    If you don't know the answer, just say that you don't know, don't try to make up an answer.
    Provide the confidence score and the source context snippet you used to answer.
    
    Context:
    {context}
    
    Question: {question}
    
    Format the answer strictly as a JSON object:
    {{
      "answer": "...",
      "confidenceScore": "...",
      "sourceContext": "...",
      "recommendations": "..."
    }}
  `);
  
  const model = new ChatGroq({
    apiKey: process.env.GROK_API_KEY,
    model: 'llama-3.1-8b-instant',
    maxRetries: 2
  });
  
  const chain = RunnableSequence.from([
    {
      context: retriever.pipe(formatDocumentsAsString),
      question: new StringOutputParser(),
    },
    prompt,
    model,
    new StringOutputParser(),
  ]);
  
  const result = await chain.invoke(
    question,
    langSmithRunConfig('contract-rag-question', {
      contractId: contractId?.toString() || 'all',
    })
  );
  
  try {
    return JSON.parse(result.replace(/```json/g, '').replace(/```/g, '').trim());
  } catch (e) {
    return {
      answer: result,
      confidenceScore: "Unknown",
      sourceContext: "Failed to parse JSON"
    };
  }
};
