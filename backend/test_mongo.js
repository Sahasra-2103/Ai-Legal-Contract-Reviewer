import dotenv from 'dotenv';
dotenv.config({ override: true });
import mongoose from 'mongoose';

const uri = process.env.MONGO_URI;
if (!uri) {
  console.error('MONGO_URI is not set');
  process.exit(1);
}

console.log('Connecting to MongoDB Atlas...');
try {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
  console.log('SUCCESS: MongoDB Atlas connected');
  console.log('Database:', mongoose.connection.db.databaseName);
  await mongoose.disconnect();
  process.exit(0);
} catch (err) {
  console.error('FAILED:', err.message);
  process.exit(1);
}
