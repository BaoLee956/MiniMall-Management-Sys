import express from 'express';
import { getAllUsers, updateUser, resetUserPassword } from '../controllers/user.controller.js';
import { verifyToken, isAdmin } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', verifyToken, isAdmin, getAllUsers);
router.patch('/:id', verifyToken, isAdmin, updateUser);
router.post('/:id/reset-password', verifyToken, isAdmin, resetUserPassword);

export default router;
