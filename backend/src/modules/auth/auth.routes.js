import express from 'express';
import { verifyToken, isAdmin, loginRateLimiter } from '../../core/middlewares/auth.js';
import { validate } from '../../core/validate.js';
import { register, login, changePassword } from './auth.controller.js';
import { registerSchema, loginSchema, changePasswordSchema } from './auth.validator.js';

const router = express.Router();

router.post('/register', verifyToken, isAdmin, validate(registerSchema), register);
router.post('/login', loginRateLimiter, validate(loginSchema), login);
router.post('/change-password', verifyToken, validate(changePasswordSchema), changePassword);

export default router;
