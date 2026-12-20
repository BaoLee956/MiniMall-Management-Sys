import express from 'express';
import { verifyToken, isAdmin } from '../../core/middlewares/auth.js';
import { validate } from '../../core/validate.js';
import { getAllUsers, updateUser, resetUserPassword } from './user.controller.js';
import { userIdParams, updateUserSchema, resetPasswordSchema } from './user.validator.js';

const router = express.Router();

router.use(verifyToken, isAdmin);
router.get('/', getAllUsers);
router.patch('/:id', validate(userIdParams, 'params'), validate(updateUserSchema), updateUser);
router.post('/:id/reset-password', validate(userIdParams, 'params'), validate(resetPasswordSchema), resetUserPassword);

export default router;
