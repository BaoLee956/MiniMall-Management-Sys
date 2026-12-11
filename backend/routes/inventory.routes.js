import express from 'express';
import {
  importInventory,
  getExpiringBatches,
  getInventoryByProduct,
} from '../controllers/inventory.controller.js';
import { verifyToken, isAdmin } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/import', verifyToken, isAdmin, importInventory);
router.get('/fefo', verifyToken, isAdmin, getExpiringBatches);
router.get('/', verifyToken, getInventoryByProduct);

export default router;
