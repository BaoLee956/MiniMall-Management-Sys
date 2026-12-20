import { z } from 'zod';
import { idParams } from '../../core/validate.js';

export const userIdParams = idParams('ID nhân viên không hợp lệ');

export const updateUserSchema = z.object({
  // Vai trò cố định từ lúc tạo: gửi kèm trường role là bị từ chối.
  role: z.never({ error: 'Vai trò tài khoản được cố định khi tạo, không thể chuyển sang vị trí khác' }).optional(),
  isActive: z.boolean({ error: 'Vui lòng cung cấp trạng thái hoạt động (isActive) hợp lệ' }),
});

export const resetPasswordSchema = z.object({
  newPassword: z
    .string({ error: 'Mật khẩu mới phải là chuỗi có ít nhất 8 ký tự' })
    .min(8, 'Mật khẩu mới phải là chuỗi có ít nhất 8 ký tự'),
});
