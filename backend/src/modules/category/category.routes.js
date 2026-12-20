import express from 'express';
import { verifyToken, isAdmin } from '../../core/middlewares/auth.js';
import { validate } from '../../core/validate.js';
import { getAllCategories, createCategory } from './category.controller.js';
import { createCategorySchema } from './category.validator.js';

const router = express.Router();

router.get('/', verifyToken, getAllCategories);
router.post('/', verifyToken, isAdmin, validate(createCategorySchema), createCategory);

export default router;
