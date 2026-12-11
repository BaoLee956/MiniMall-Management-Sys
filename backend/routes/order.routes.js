import express from 'express';
import {
  createOrder,
  getDailyOrders,
  getOrderById,
  cancelOrder,
} from '../controllers/order.controller.js';
import { verifyToken, isAdmin } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/', verifyToken, createOrder);
router.get('/daily', verifyToken, isAdmin, getDailyOrders);
router.get('/:id', verifyToken, getOrderById);
router.post('/:id/cancel', verifyToken, isAdmin, cancelOrder);

export default router;
