import express from 'express';
import { verifyToken, isAdmin } from '../../core/middlewares/auth.js';
import { validate } from '../../core/validate.js';
import { getAllProducts, createProduct, updateProduct } from './product.controller.js';
import { createProductSchema, updateProductSchema, productIdParams } from './product.validator.js';

const router = express.Router();

router.get('/', verifyToken, getAllProducts);
router.post('/', verifyToken, isAdmin, validate(createProductSchema), createProduct);
router.put('/:id', verifyToken, isAdmin, validate(productIdParams, 'params'), validate(updateProductSchema), updateProduct);

export default router;
