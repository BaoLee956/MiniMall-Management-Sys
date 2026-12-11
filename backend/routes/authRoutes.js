import express from 'express';
import { register, login } from '../controllers/authController.js';
import { verifyToken, isAdmin, loginRateLimiter } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/register', verifyToken, isAdmin, register);
router.post('/login', loginRateLimiter, login);

export default router;
