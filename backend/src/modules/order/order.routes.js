import express from 'express';
import { verifyToken, isAdmin, isCashier, isCashierOrAdmin } from '../../core/middlewares/auth.js';
import { validate } from '../../core/validate.js';
import { createOrder, getOrders, getDailyOrders, getOrderById, cancelOrder } from './order.controller.js';
import { createOrderSchema, cancelOrderSchema, orderIdParams } from './order.validator.js';

const router = express.Router();

router.use(verifyToken);

router.get('/', isCashierOrAdmin, getOrders);
// Chỉ thu ngân bán hàng; Admin giám sát và hủy hóa đơn.
router.post('/', isCashier, validate(createOrderSchema), createOrder);
router.get('/daily', isAdmin, getDailyOrders);
router.get('/:id', isCashierOrAdmin, validate(orderIdParams, 'params'), getOrderById);
router.post('/:id/cancel', isAdmin, validate(orderIdParams, 'params'), validate(cancelOrderSchema), cancelOrder);

export default router;
