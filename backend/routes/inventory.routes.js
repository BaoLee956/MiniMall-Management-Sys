import express from 'express';
import {
  importInventory,
  getExpiringBatches,
  getInventoryByProduct,
  getLowStockProducts,
  adjustBatch,
  disposeBatch,
  updateMinStock,
  getInventoryLogs,
} from '../controllers/inventory.controller.js';
import { verifyToken, isInventory, isAdminOrInventory } from '../src/core/middlewares/auth.js';

const router = express.Router();

router.get('/', verifyToken, isAdminOrInventory, getInventoryByProduct);
router.get('/fefo', verifyToken, isAdminOrInventory, getExpiringBatches);
router.get('/low-stock', verifyToken, isAdminOrInventory, getLowStockProducts);
router.get('/logs', verifyToken, isAdminOrInventory, getInventoryLogs);

router.post('/import', verifyToken, isInventory, importInventory);
router.post('/batches/:id/adjust', verifyToken, isInventory, adjustBatch);
router.post('/batches/:id/dispose', verifyToken, isInventory, disposeBatch);
router.patch('/products/:productId/min-stock', verifyToken, isInventory, updateMinStock);

export default router;
