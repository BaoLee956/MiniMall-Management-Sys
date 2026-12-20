import { z } from 'zod';
import { sendError } from './http.js';

// Kiểm tra req[source] theo schema Zod; sai thì trả 400 với thông báo của lỗi đầu tiên.
// Dữ liệu đã chuẩn hóa (trim, giá trị mặc định...) được ghi đè lại vào req[source].
export const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) {
    return sendError(res, 400, result.error.issues[0]?.message || 'Dữ liệu không hợp lệ');
  }
  req[source] = result.data;
  return next();
};

export const objectId = (message) => z.string({ error: message }).regex(/^[a-f\d]{24}$/i, message);

export const idParams = (message) => z.object({ id: objectId(message) });
