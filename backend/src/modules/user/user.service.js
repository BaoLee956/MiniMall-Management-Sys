import User from './user.model.js';
import { AppError } from '../../core/errors.js';
import { hashPassword } from '../auth/auth.service.js';

const findStaffOrThrow = async (id, projection) => {
  const user = await User.findById(id).select(projection);
  if (!user) {
    throw new AppError(404, 'Không tìm thấy tài khoản nhân viên');
  }
  return user;
};

export const listUsers = () => User.find().select('-password').sort({ createdAt: -1 });

// Khóa / mở khóa nhân viên. Tài khoản Admin duy nhất không thể bị khóa.
export const setActive = async (id, isActive) => {
  const user = await findStaffOrThrow(id, '-password');
  if (user.role === 'Admin') {
    throw new AppError(400, 'Tài khoản Admin duy nhất của hệ thống không thể bị khóa');
  }
  user.isActive = isActive;
  await user.save();
  return user;
};

export const resetPassword = async (id, newPassword) => {
  const user = await findStaffOrThrow(id);
  user.password = await hashPassword(newPassword);
  await user.save();
  return user;
};
