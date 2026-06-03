import 'dotenv/config';
import { ingestDocumentToVectorStore } from './services/ragService.js';
import mongoose from 'mongoose';

async function test() {
  const result = await ingestDocumentToVectorStore('This is a test contract clause about confidentiality.', new mongoose.Types.ObjectId());
  console.log('Ingestion result:', result);
}
test();
