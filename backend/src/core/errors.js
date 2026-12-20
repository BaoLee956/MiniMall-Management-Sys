import { sendError } from './http.js';

// Lỗi nghiệp vụ có mã HTTP rõ ràng; được errorHandler chuyển thành phản hồi JSON.
export class AppError extends Error {
  constructor(status, message, data = null) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.data = data;
  }
}

export const badRequest = (message) => new AppError(400, message);
export const forbidden = (message) => new AppError(403, message);
export const notFound = (message) => new AppError(404, message);
export const conflict = (message) => new AppError(409, message);

// Bọc handler async để lỗi được chuyển tới errorHandler thay vì làm treo request.
export const asyncHandler = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

export const notFoundHandler = (req, res) => sendError(res, 404, 'Không tìm thấy API được yêu cầu');

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  if (err instanceof AppError) {
    return sendError(res, err.status, err.message, err.data);
  }
  if (err?.type === 'entity.parse.failed') {
    return sendError(res, 400, 'Dữ liệu gửi lên không phải JSON hợp lệ');
  }
  if (err?.name === 'ValidationError' && err.errors) {
    return sendError(res, 400, Object.values(err.errors).map((e) => e.message).join(', '));
  }
  if (err?.name === 'CastError') {
    return sendError(res, 400, 'ID không hợp lệ');
  }
  if (err?.code === 11000) {
    return sendError(res, 409, 'Dữ liệu bị trùng với bản ghi đã có');
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error(err);
  }
  return sendError(res, 500, 'Lỗi máy chủ, vui lòng thử lại sau');
};
