import express from 'express';
import {
  createMomoSession,
  getSessionStatus,
  cancelSession,
  getSandboxSession,
  sandboxPay,
  sandboxDecline,
} from '../controllers/payment.controller.js';
import { verifyToken } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/momo-sandbox', verifyToken, createMomoSession);
router.get('/momo-sandbox/:ref', verifyToken, getSessionStatus);
router.post('/momo-sandbox/:ref/cancel', verifyToken, cancelSession);

router.get('/sandbox/:ref', getSandboxSession);
router.post('/sandbox/:ref/pay', sandboxPay);
router.post('/sandbox/:ref/decline', sandboxDecline);

export default router;
