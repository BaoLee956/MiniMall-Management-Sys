import jwt from 'jsonwebtoken';
import User from '../../modules/user/user.model.js';
import { getJwtSecret } from '../config/env.js';
import { sendError } from '../http.js';

const loginAttempts = new Map();
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 15;

// Giới hạn số lần đăng nhập theo IP (lưu trong bộ nhớ tiến trình).
export const loginRateLimiter = (req, res, next) => {
  const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';
  const now = Date.now();
  const record = loginAttempts.get(clientIp);

  if (!record || now - record.windowStart > RATE_LIMIT_WINDOW_MS) {
    loginAttempts.set(clientIp, { count: 1, windowStart: now });
    return next();
  }

  if (record.count >= MAX_LOGIN_ATTEMPTS) {
    return sendError(res, 429, 'Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau 1 phút');
  }

  record.count += 1;
  return next();
};

// Xác thực JWT và kiểm tra tài khoản còn hoạt động (khóa tài khoản có hiệu lực ngay).
export const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return sendError(res, 401, 'Không tìm thấy token xác thực hoặc định dạng không hợp lệ');
  }

  try {
    const decoded = jwt.verify(authHeader.split(' ')[1], getJwtSecret());
    const user = await User.findById(decoded.id).select('_id username role isActive');
    if (!user || !user.isActive) {
      return sendError(res, 401, 'Tài khoản không tồn tại hoặc đã bị khóa');
    }

    req.user = { id: user._id.toString(), username: user.username, role: user.role };
    return next();
  } catch {
    return sendError(res, 401, 'Token không hợp lệ hoặc đã hết hạn');
  }
};

// Chỉ cho các vai trò được liệt kê đi tiếp; vai trò khác nhận 403 với thông báo riêng.
export const requireRoles = (roles, message) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return sendError(res, 403, message);
  }
  return next();
};

export const isAdmin = requireRoles(['Admin'], 'Bạn không có quyền quản trị');
export const isCashier = requireRoles(['Cashier'], 'Chức năng này chỉ dành cho Thu ngân tại quầy');
export const isInventory = requireRoles(['Inventory'], 'Chức năng này chỉ dành cho nhân viên Kiểm kho');
export const isCashierOrAdmin = requireRoles(['Cashier', 'Admin'], 'Bạn không có quyền xem danh sách hóa đơn');
export const isAdminOrInventory = requireRoles(['Admin', 'Inventory'], 'Bạn không có quyền truy cập dữ liệu kho');
