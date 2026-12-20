import express from 'express';
import { register, login, changePassword } from '../controllers/authController.js';
import { verifyToken, isAdmin, loginRateLimiter } from '../src/core/middlewares/auth.js';

const router = express.Router();

router.post('/register', verifyToken, isAdmin, register);
router.post('/login', loginRateLimiter, login);
router.post('/change-password', verifyToken, changePassword);

export default router;
