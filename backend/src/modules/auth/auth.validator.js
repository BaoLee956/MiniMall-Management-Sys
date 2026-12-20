import { z } from 'zod';

const INVALID_CREDENTIALS = 'Tên đăng nhập và mật khẩu phải là chuỗi hợp lệ';
const ONLY_STAFF_ROLES =
  'Hệ thống chỉ có duy nhất 1 Admin. Chỉ được tạo tài khoản Thu ngân (Cashier) hoặc Kiểm kho (Inventory)';
const LOGIN_REQUIRED = 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu hợp lệ';
const CHANGE_PASSWORD_REQUIRED = 'Vui lòng nhập mật khẩu hiện tại và mật khẩu mới hợp lệ';

export const registerSchema = z.object({
  username: z.string({ error: INVALID_CREDENTIALS }).trim().min(1, INVALID_CREDENTIALS),
  password: z.string({ error: INVALID_CREDENTIALS }).min(1, INVALID_CREDENTIALS),
  role: z.enum(['Cashier', 'Inventory'], { error: ONLY_STAFF_ROLES }).default('Cashier'),
});

export const loginSchema = z.object({
  username: z.string({ error: LOGIN_REQUIRED }).trim().min(1, LOGIN_REQUIRED),
  password: z.string({ error: LOGIN_REQUIRED }).min(1, LOGIN_REQUIRED),
});

export const changePasswordSchema = z.object({
  oldPassword: z.string({ error: CHANGE_PASSWORD_REQUIRED }).min(1, CHANGE_PASSWORD_REQUIRED),
  newPassword: z.string({ error: CHANGE_PASSWORD_REQUIRED }).min(8, 'Mật khẩu mới phải có ít nhất 8 ký tự'),
});
