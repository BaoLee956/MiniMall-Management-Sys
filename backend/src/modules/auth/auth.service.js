import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../user/user.model.js';
import { getJwtSecret } from '../../core/config/env.js';
import { AppError } from '../../core/errors.js';

export const hashPassword = async (password) => bcrypt.hash(password, await bcrypt.genSalt(10));

// Admin tạo tài khoản nhân viên (chỉ Thu ngân hoặc Kiểm kho).
export const registerStaff = async ({ username, password, role }) => {
  if (await User.exists({ username })) {
    throw new AppError(409, 'Tên đăng nhập đã tồn tại trong hệ thống');
  }

  const user = await User.create({
    username,
    password: await hashPassword(password),
    role,
    isActive: true,
  });

  return { id: user._id, username: user.username, role: user.role, isActive: user.isActive };
};

export const login = async ({ username, password }) => {
  const user = await User.findOne({ username });
  if (!user) {
    throw new AppError(401, 'Sai tài khoản hoặc mật khẩu');
  }
  if (!user.isActive) {
    throw new AppError(403, 'Tài khoản của bạn đã bị khóa, vui lòng liên hệ quản trị viên');
  }
  if (!(await bcrypt.compare(password, user.password))) {
    throw new AppError(401, 'Sai tài khoản hoặc mật khẩu');
  }

  const token = jwt.sign({ id: user._id, role: user.role }, getJwtSecret(), { expiresIn: '1d' });
  return { token, user: { id: user._id, username: user.username, role: user.role } };
};

export const changePassword = async (userId, { oldPassword, newPassword }) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError(404, 'Không tìm thấy tài khoản');
  }
  if (!(await bcrypt.compare(oldPassword, user.password))) {
    throw new AppError(400, 'Mật khẩu hiện tại không đúng');
  }

  user.password = await hashPassword(newPassword);
  await user.save();
};
