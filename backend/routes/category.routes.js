import express from 'express';
import { getAllCategories, createCategory } from '../controllers/category.controller.js';
import { verifyToken, isAdmin } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', verifyToken, getAllCategories);
router.post('/', verifyToken, isAdmin, createCategory);

export default router;
