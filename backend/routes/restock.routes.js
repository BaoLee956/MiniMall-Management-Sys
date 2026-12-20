import express from 'express';
import {
  createRestockRequest,
  getRestockRequests,
  getRestockSummary,
  fulfillRestockRequest,
  rejectRestockRequest,
} from '../controllers/restock.controller.js';
import {
  verifyToken,
  isCashier,
  isInventory,
  isAdminOrInventory,
} from '../src/core/middlewares/auth.js';

const router = express.Router();

router.get('/', verifyToken, getRestockRequests);
router.get('/summary', verifyToken, isAdminOrInventory, getRestockSummary);
router.post('/', verifyToken, isCashier, createRestockRequest);
router.post('/:id/fulfill', verifyToken, isInventory, fulfillRestockRequest);
router.post('/:id/reject', verifyToken, isInventory, rejectRestockRequest);

export default router;
