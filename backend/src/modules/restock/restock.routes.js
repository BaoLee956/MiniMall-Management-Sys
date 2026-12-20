import express from 'express';
import { verifyToken, isCashier, isInventory, isAdminOrInventory } from '../../core/middlewares/auth.js';
import { validate } from '../../core/validate.js';
import {
  createRestockRequest,
  getRestockRequests,
  getRestockSummary,
  fulfillRestockRequest,
  rejectRestockRequest,
} from './restock.controller.js';
import { restockIdParams, createRestockSchema, fulfillRestockSchema, rejectRestockSchema } from './restock.validator.js';

const router = express.Router();

router.use(verifyToken);

router.get('/', getRestockRequests);
router.get('/summary', isAdminOrInventory, getRestockSummary);
router.post('/', isCashier, validate(createRestockSchema), createRestockRequest);
router.post('/:id/fulfill', isInventory, validate(restockIdParams, 'params'), validate(fulfillRestockSchema), fulfillRestockRequest);
router.post('/:id/reject', isInventory, validate(restockIdParams, 'params'), validate(rejectRestockSchema), rejectRestockRequest);

export default router;
