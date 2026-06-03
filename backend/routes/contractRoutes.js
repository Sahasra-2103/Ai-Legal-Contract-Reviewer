import express from 'express';
import {
  uploadContract,
  listContracts,
  getContract,
  getRiskStats,
  exportRiskReport,
  analyzeContract,
} from '../controllers/contractController.js';
import { protect } from '../middleware/authMiddleware.js';
import multer from 'multer';

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

router.post('/upload', protect, upload.single('file'), uploadContract);
router.get('/list', protect, listContracts);
router.get('/risk-stats', protect, getRiskStats);
router.get('/:id/report', protect, exportRiskReport);
router.get('/:id', protect, getContract);
router.post('/analyze/:id', protect, analyzeContract);

export default router;
