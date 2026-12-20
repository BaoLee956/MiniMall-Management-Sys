import { asyncHandler } from '../../core/errors.js';
import { sendSuccess } from '../../core/http.js';
import * as userService from './user.service.js';

export const getAllUsers = asyncHandler(async (req, res) => {
  const users = await userService.listUsers();
  return sendSuccess(res, 200, 'Lấy danh sách nhân viên thành công', users);
});

export const updateUser = asyncHandler(async (req, res) => {
  const user = await userService.setActive(req.params.id, req.body.isActive);
  return sendSuccess(res, 200, 'Cập nhật trạng thái nhân viên thành công', user);
});

export const resetUserPassword = asyncHandler(async (req, res) => {
  const user = await userService.resetPassword(req.params.id, req.body.newPassword);
  return sendSuccess(res, 200, `Đã đặt lại mật khẩu cho tài khoản "${user.username}"`);
});
