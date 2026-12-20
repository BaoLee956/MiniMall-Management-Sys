import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../../src/modules/user/user.model.js';

export const DEFAULT_PASSWORD = '12345678';

let userSeq = 0;

export const createUser = async (role = 'Cashier', overrides = {}) => {
  userSeq += 1;
  const password = overrides.password ?? DEFAULT_PASSWORD;
  const user = await User.create({
    username: overrides.username ?? `${role.toLowerCase()}${userSeq}`,
    password: await bcrypt.hash(password, 4),
    role,
    isActive: overrides.isActive ?? true,
  });
  return user;
};

// Ký token giống authController.login, để test không phải gọi /login (bị giới hạn 15 lần/phút).
export const tokenFor = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1h' });

export const authHeader = (user) => ({ Authorization: `Bearer ${tokenFor(user)}` });
