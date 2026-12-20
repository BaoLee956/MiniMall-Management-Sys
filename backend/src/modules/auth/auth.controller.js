import { asyncHandler } from '../../core/errors.js';
import { sendSuccess } from '../../core/http.js';
import * as authService from './auth.service.js';

export const register = asyncHandler(async (req, res) => {
  const user = await authService.registerStaff(req.body);
  return sendSuccess(res, 201, 'Tạo tài khoản nhân viên thành công', user);
});

export const login = asyncHandler(async (req, res) => {
  const { token, user } = await authService.login(req.body);
  // Giữ token và role ở cấp ngoài cùng như API cũ để frontend không phải sửa.
  return sendSuccess(res, 200, 'Đăng nhập thành công', user, { token, role: user.role });
});

export const changePassword = asyncHandler(async (req, res) => {
  await authService.changePassword(req.user.id, req.body);
  return sendSuccess(res, 200, 'Đổi mật khẩu thành công');
});
