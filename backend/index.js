import express from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';

import authRoutes from './routes/authRoutes.js';
import contractRoutes from './routes/contractRoutes.js';
import ragRoutes from './routes/ragRoutes.js';
import { errorHandler, notFound } from './middleware/errorMiddleware.js';
import { configureLangSmith } from './config/langsmith.js';

dotenv.config({ override: true });
configureLangSmith();

mongoose.set('bufferCommands', false);

const app = express();

const databaseState = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

let mongoConnectionPromise = null;

const getMongoUri = () => {
  if (process.env.MONGO_URI) {
    return process.env.MONGO_URI;
  }

  if (process.env.NODE_ENV !== 'production') {
    return 'mongodb://127.0.0.1:27017/ai-contract-intel';
  }

  return null;
};

const connectDatabase = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (mongoConnectionPromise) {
    return mongoConnectionPromise;
  }

  const mongoUri = getMongoUri();
  if (!mongoUri) {
    throw new Error('MONGO_URI is not configured');
  }

  mongoConnectionPromise = mongoose
    .connect(mongoUri, { serverSelectionTimeoutMS: 15000 })
    .then(() => {
      console.log(`MongoDB connected (${mongoose.connection.db.databaseName})`);
      return mongoose.connection;
    })
    .catch((error) => {
      mongoConnectionPromise = null;
      throw error;
    });

  return mongoConnectionPromise;
};

// Security Middlewares
app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL || '*' }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
});
// app.use('/api/', limiter);

const requireDatabase = async (req, res, next) => {
  try {
    await connectDatabase();
    return next();
  } catch (error) {
    console.error(`Database connection failed: ${error.message}`);
    return res.status(503).json({
      message:
        'Database connection failed. Check MONGO_URI and MongoDB Atlas network access.',
      database: databaseState[mongoose.connection.readyState] || 'unknown',
    });
  }
};

// Routes
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    database: databaseState[mongoose.connection.readyState] || 'unknown',
  });
});

app.use('/api/auth', requireDatabase, authRoutes);
app.use('/api/contracts', requireDatabase, contractRoutes);
app.use('/api/rag', requireDatabase, ragRoutes);

// Error Handling Middlewares
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
let serverStarted = false;

const startServer = () => {
  if (serverStarted) {
    return;
  }

  serverStarted = true;
  app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
};

if (process.env.NODE_ENV !== 'production') {
  startServer();

  connectDatabase()
    .then(() => {
      startServer();
    })
    .catch((error) => {
      console.error(`MongoDB connection failed: ${error.message}`);
      console.warn(
        'Starting API without database — login and contracts require MongoDB Atlas.'
      );
      console.warn(
        'Check: Atlas cluster is running, IP is whitelisted (0.0.0.0/0 for dev), and MONGO_URI in backend/.env is correct.'
      );
      startServer();
    });
}

// For Vercel Serverless
export default app;
