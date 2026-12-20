import express from 'express';
import { verifyToken, isCashier } from '../../core/middlewares/auth.js';
import { validate } from '../../core/validate.js';
import {
  createMomoSession,
  getSessionStatus,
  cancelSession,
  getSandboxSession,
  sandboxPay,
  sandboxDecline,
} from './payment.controller.js';
import { createSessionSchema, refParams } from './payment.validator.js';

const router = express.Router();
const validRef = validate(refParams, 'params');

// Phía quầy: thu ngân tạo phiên, theo dõi trạng thái, hủy phiên.
router.post('/momo-sandbox', verifyToken, isCashier, validate(createSessionSchema), createMomoSession);
router.get('/momo-sandbox/:ref', verifyToken, isCashier, validRef, getSessionStatus);
router.post('/momo-sandbox/:ref/cancel', verifyToken, isCashier, validRef, cancelSession);

// Phía khách (trang sandbox mở từ QR): không đăng nhập, chỉ cần mã giao dịch.
router.get('/sandbox/:ref', validRef, getSandboxSession);
router.post('/sandbox/:ref/pay', validRef, sandboxPay);
router.post('/sandbox/:ref/decline', validRef, sandboxDecline);

export default router;
