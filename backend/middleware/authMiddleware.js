import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { getJwtSecret } from '../config/env.js';

const loginAttempts = new Map();
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 15;

export const loginRateLimiter = (req, res, next) => {
  try {
    const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    const record = loginAttempts.get(clientIp);

    if (!record || now - record.windowStart > RATE_LIMIT_WINDOW_MS) {
      loginAttempts.set(clientIp, { count: 1, windowStart: now });
      return next();
    }

    if (record.count >= MAX_LOGIN_ATTEMPTS) {
      return res.status(429).json({
        success: false,
        message: 'Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau 1 phút',
        data: null,
      });
    }

    record.count += 1;
    return next();
  } catch (error) {
    return next();
  }
};

export const verifyToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Không tìm thấy token xác thực hoặc định dạng không hợp lệ',
        data: null,
      });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, getJwtSecret());

    const user = await User.findById(decoded.id).select('_id username role isActive');
    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Tài khoản không tồn tại hoặc đã bị khóa',
        data: null,
      });
    }

    req.user = {
      id: user._id.toString(),
      username: user.username,
      role: user.role,
    };

    return next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Token không hợp lệ hoặc đã hết hạn',
      data: null,
    });
  }
};

export const isAdmin = (req, res, next) => {
  try {
    if (!req.user || req.user.role !== 'Admin') {
      return res.status(403).json({
        success: false,
        message: 'Bạn không có quyền quản trị',
        data: null,
      });
    }
    return next();
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ khi kiểm tra quyền',
      data: null,
    });
  }
};

export const isCashier = (req, res, next) => {
  try {
    if (!req.user || req.user.role !== 'Cashier') {
      return res.status(403).json({
        success: false,
        message: 'Chức năng này chỉ dành cho Thu ngân tại quầy',
        data: null,
      });
    }
    return next();
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ khi kiểm tra quyền',
      data: null,
    });
  }
};

export const isCashierOrAdmin = (req, res, next) => {
  try {
    if (!req.user || (req.user.role !== 'Cashier' && req.user.role !== 'Admin')) {
      return res.status(403).json({
        success: false,
        message: 'Bạn không có quyền xem danh sách hóa đơn',
        data: null,
      });
    }
    return next();
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ khi kiểm tra quyền',
      data: null,
    });
  }
};

export const isInventory = (req, res, next) => {
  try {
    if (!req.user || req.user.role !== 'Inventory') {
      return res.status(403).json({
        success: false,
        message: 'Chức năng này chỉ dành cho nhân viên Kiểm kho',
        data: null,
      });
    }
    return next();
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ khi kiểm tra quyền',
      data: null,
    });
  }
};

export const isAdminOrInventory = (req, res, next) => {
  try {
    if (!req.user || (req.user.role !== 'Admin' && req.user.role !== 'Inventory')) {
      return res.status(403).json({
        success: false,
        message: 'Bạn không có quyền truy cập dữ liệu kho',
        data: null,
      });
    }
    return next();
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ khi kiểm tra quyền',
      data: null,
    });
  }
};
