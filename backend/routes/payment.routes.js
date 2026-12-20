import express from 'express';
import {
  createMomoSession,
  getSessionStatus,
  cancelSession,
  getSandboxSession,
  sandboxPay,
  sandboxDecline,
} from '../controllers/payment.controller.js';
import { verifyToken, isCashier } from '../src/core/middlewares/auth.js';

const router = express.Router();

router.post('/momo-sandbox', verifyToken, isCashier, createMomoSession);
router.get('/momo-sandbox/:ref', verifyToken, isCashier, getSessionStatus);
router.post('/momo-sandbox/:ref/cancel', verifyToken, isCashier, cancelSession);

router.get('/sandbox/:ref', getSandboxSession);
router.post('/sandbox/:ref/pay', sandboxPay);
router.post('/sandbox/:ref/decline', sandboxDecline);

export default router;
