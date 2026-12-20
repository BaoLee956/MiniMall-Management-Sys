import express from 'express';
import { verifyToken, isInventory, isAdminOrInventory } from '../../core/middlewares/auth.js';
import { validate } from '../../core/validate.js';
import {
  importInventory,
  getExpiringBatches,
  getInventoryByProduct,
  getLowStockProducts,
  adjustBatch,
  disposeBatch,
  updateMinStock,
  getInventoryLogs,
} from './inventory.controller.js';
import {
  importSchema,
  batchIdParams,
  adjustSchema,
  disposeSchema,
  productIdParams,
  minStockSchema,
} from './inventory.validator.js';

const router = express.Router();

router.use(verifyToken);

// Admin chỉ xem (giám sát); thao tác kho chỉ dành cho Kiểm kho.
router.get('/', isAdminOrInventory, getInventoryByProduct);
router.get('/fefo', isAdminOrInventory, getExpiringBatches);
router.get('/low-stock', isAdminOrInventory, getLowStockProducts);
router.get('/logs', isAdminOrInventory, getInventoryLogs);

router.post('/import', isInventory, validate(importSchema), importInventory);
router.post('/batches/:id/adjust', isInventory, validate(batchIdParams, 'params'), validate(adjustSchema), adjustBatch);
router.post('/batches/:id/dispose', isInventory, validate(batchIdParams, 'params'), validate(disposeSchema), disposeBatch);
router.patch(
  '/products/:productId/min-stock',
  isInventory,
  validate(productIdParams, 'params'),
  validate(minStockSchema),
  updateMinStock
);

export default router;
