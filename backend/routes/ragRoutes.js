import express from 'express';
import { queryRAG } from '../services/ragService.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/query', protect, async (req, res) => {
  try {
    const { question, contractId } = req.body;
    if (!question) {
      return res.status(400).json({ message: 'Question is required' });
    }
    const answer = await queryRAG(question, contractId);
    res.json(answer);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
