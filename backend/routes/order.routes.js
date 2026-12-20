import express from 'express';
import {
  createOrder,
  getOrders,
  getDailyOrders,
  getOrderById,
  cancelOrder,
} from '../controllers/order.controller.js';
import { verifyToken, isAdmin, isCashier, isCashierOrAdmin } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', verifyToken, isCashierOrAdmin, getOrders);
router.post('/', verifyToken, isCashier, createOrder);
router.get('/daily', verifyToken, isAdmin, getDailyOrders);
router.get('/:id', verifyToken, isCashierOrAdmin, getOrderById);
router.post('/:id/cancel', verifyToken, isAdmin, cancelOrder);

export default router;
