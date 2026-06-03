import 'dotenv/config';
import { runContractAnalysisGraph } from './services/agentService.js';
import { ingestDocumentToVectorStore, queryRAG } from './services/ragService.js';
import mongoose from 'mongoose';

async function test() {
  console.log('Testing Agent...');
  try {
    const text = 'This is a Confidentiality clause. The receiving party must not disclose information. In case of breach, the termination of this contract is immediate.';
    const result = await runContractAnalysisGraph(text);
    console.log('Agent Result:', JSON.stringify(result, null, 2));
    
    console.log('\nTesting RAG Ingestion...');
    const id = new mongoose.Types.ObjectId();
    const ingestRes = await ingestDocumentToVectorStore(text, id);
    console.log('Ingestion success:', ingestRes);
    
    console.log('\nTesting RAG Query...');
    const answer = await queryRAG('What happens in case of breach?', id);
    console.log('Query result:', answer);
    
  } catch (err) {
    console.error('Test Failed:', err);
  }
}
test();
