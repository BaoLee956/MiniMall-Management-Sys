import crypto from 'crypto';
import mongoose from 'mongoose';
import PaymentSession from '../models/paymentSession.model.js';
import Product from '../models/product.model.js';

const SESSION_TTL_MS = 10 * 60 * 1000;
const SANDBOX_OTP = '123456';
const SANDBOX_MERCHANT = 'MINIPOS STORE';
const REF_PATTERN = /^MOMO[0-9A-F]{8}$/;

const generateRef = () => `MOMO${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

const effectiveStatus = (session) => {
  if (session.status === 'PENDING' && session.expiresAt.getTime() <= Date.now()) {
    return 'EXPIRED';
  }
  return session.status;
};

const sendError = (res, status, message) =>
  res.status(status).json({ success: false, message, data: null });

const isOwnerOrAdmin = (session, user) =>
  user.role === 'Admin' || session.createdBy.toString() === user.id;

export const createMomoSession = async (req, res) => {
  try {
    const { items } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return sendError(res, 400, 'Danh sách sản phẩm là bắt buộc');
    }

    const merged = new Map();
    for (const item of items) {
      if (
        !item ||
        typeof item.productId !== 'string' ||
        !mongoose.Types.ObjectId.isValid(item.productId) ||
        !Number.isInteger(item.quantity) ||
        item.quantity <= 0
      ) {
        return sendError(
          res,
          400,
          'Mỗi sản phẩm phải có mã hợp lệ và số lượng là số nguyên lớn hơn 0'
        );
      }
      merged.set(item.productId, (merged.get(item.productId) || 0) + item.quantity);
    }

    const products = await Product.find({
      _id: { $in: Array.from(merged.keys()) },
      isActive: true,
    });

    if (products.length !== merged.size) {
      return sendError(res, 400, 'Có sản phẩm không tồn tại hoặc đã ngừng kinh doanh');
    }

    const amount = products.reduce(
      (sum, product) => sum + product.retailPrice * merged.get(product._id.toString()),
      0
    );

    let session = null;
    for (let attempt = 0; attempt < 5 && !session; attempt += 1) {
      try {
        session = await PaymentSession.create({
          ref: generateRef(),
          method: 'MOMO',
          amount,
          expiresAt: new Date(Date.now() + SESSION_TTL_MS),
          createdBy: req.user.id,
        });
      } catch (error) {
        if (error.code !== 11000) {
          throw error;
        }
      }
    }

    if (!session) {
      return sendError(res, 500, 'Không thể tạo mã giao dịch, vui lòng thử lại');
    }

    return res.status(201).json({
      success: true,
      message: 'Tạo phiên thanh toán MoMo mô phỏng thành công',
      data: {
        ref: session.ref,
        amount: session.amount,
        status: effectiveStatus(session),
        expiresAt: session.expiresAt,
        sandboxPath: `/momo-sandbox?ref=${session.ref}`,
      },
    });
  } catch (error) {
    return sendError(res, 500, 'Lỗi máy chủ khi tạo phiên thanh toán MoMo');
  }
};

export const getSessionStatus = async (req, res) => {
  try {
    const { ref } = req.params;
    if (!REF_PATTERN.test(ref)) {
      return sendError(res, 400, 'Mã giao dịch không hợp lệ');
    }

    const session = await PaymentSession.findOne({ ref });
    if (!session) {
      return sendError(res, 404, 'Không tìm thấy giao dịch');
    }
    if (!isOwnerOrAdmin(session, req.user)) {
      return sendError(res, 403, 'Bạn không có quyền xem giao dịch này');
    }

    return res.status(200).json({
      success: true,
      message: 'Lấy trạng thái giao dịch thành công',
      data: {
        ref: session.ref,
        amount: session.amount,
        status: effectiveStatus(session),
        expiresAt: session.expiresAt,
        paidAt: session.paidAt,
        transId: session.transId,
      },
    });
  } catch (error) {
    return sendError(res, 500, 'Lỗi máy chủ khi lấy trạng thái giao dịch');
  }
};

export const cancelSession = async (req, res) => {
  try {
    const { ref } = req.params;
    if (!REF_PATTERN.test(ref)) {
      return sendError(res, 400, 'Mã giao dịch không hợp lệ');
    }

    const session = await PaymentSession.findOne({ ref });
    if (!session) {
      return sendError(res, 404, 'Không tìm thấy giao dịch');
    }
    if (!isOwnerOrAdmin(session, req.user)) {
      return sendError(res, 403, 'Bạn không có quyền hủy giao dịch này');
    }
    if (session.status === 'PAID' || session.status === 'CONSUMED') {
      return sendError(res, 400, 'Khách đã thanh toán, không thể hủy giao dịch');
    }

    session.status = 'CANCELLED';
    await session.save();

    return res.status(200).json({
      success: true,
      message: 'Đã hủy giao dịch MoMo',
      data: { ref: session.ref, status: session.status },
    });
  } catch (error) {
    return sendError(res, 500, 'Lỗi máy chủ khi hủy giao dịch');
  }
};

export const getSandboxSession = async (req, res) => {
  try {
    const { ref } = req.params;
    if (!REF_PATTERN.test(ref)) {
      return sendError(res, 400, 'Mã giao dịch không hợp lệ');
    }

    const session = await PaymentSession.findOne({ ref });
    if (!session) {
      return sendError(res, 404, 'Không tìm thấy giao dịch');
    }

    return res.status(200).json({
      success: true,
      message: 'Lấy thông tin giao dịch thành công',
      data: {
        ref: session.ref,
        merchant: SANDBOX_MERCHANT,
        amount: session.amount,
        status: effectiveStatus(session),
        expiresAt: session.expiresAt,
        paidAt: session.paidAt,
        transId: session.transId,
      },
    });
  } catch (error) {
    return sendError(res, 500, 'Lỗi máy chủ khi lấy thông tin giao dịch');
  }
};

export const sandboxPay = async (req, res) => {
  try {
    const { ref } = req.params;
    const { otp, simulate } = req.body;

    if (!REF_PATTERN.test(ref)) {
      return sendError(res, 400, 'Mã giao dịch không hợp lệ');
    }

    const session = await PaymentSession.findOne({ ref });
    if (!session) {
      return sendError(res, 404, 'Không tìm thấy giao dịch');
    }

    const status = effectiveStatus(session);
    if (status === 'EXPIRED') {
      return sendError(res, 400, 'Giao dịch đã hết hạn, vui lòng yêu cầu thu ngân tạo mã mới');
    }
    if (status === 'CANCELLED') {
      return sendError(res, 400, 'Giao dịch đã bị hủy');
    }
    if (status === 'PAID' || status === 'CONSUMED') {
      return sendError(res, 400, 'Giao dịch đã được thanh toán trước đó');
    }

    if (simulate === 'INSUFFICIENT_BALANCE') {
      return sendError(res, 400, 'Số dư ví MoMo không đủ để thực hiện giao dịch');
    }

    if (typeof otp !== 'string' || otp !== SANDBOX_OTP) {
      return sendError(res, 400, 'Mã OTP không chính xác');
    }

    const transId = `MM${Date.now()}${crypto.randomInt(100, 999)}`;
    const updated = await PaymentSession.findOneAndUpdate(
      { ref, status: 'PENDING', expiresAt: { $gt: new Date() } },
      { status: 'PAID', paidAt: new Date(), transId },
      { new: true }
    );

    if (!updated) {
      return sendError(res, 400, 'Giao dịch không còn ở trạng thái chờ thanh toán');
    }

    return res.status(200).json({
      success: true,
      message: 'Thanh toán thành công',
      data: {
        ref: updated.ref,
        amount: updated.amount,
        status: updated.status,
        paidAt: updated.paidAt,
        transId: updated.transId,
      },
    });
  } catch (error) {
    return sendError(res, 500, 'Lỗi máy chủ khi xử lý thanh toán sandbox');
  }
};

export const sandboxDecline = async (req, res) => {
  try {
    const { ref } = req.params;
    if (!REF_PATTERN.test(ref)) {
      return sendError(res, 400, 'Mã giao dịch không hợp lệ');
    }

    const updated = await PaymentSession.findOneAndUpdate(
      { ref, status: 'PENDING' },
      { status: 'CANCELLED' },
      { new: true }
    );

    if (!updated) {
      return sendError(res, 400, 'Giao dịch không còn ở trạng thái chờ thanh toán');
    }

    return res.status(200).json({
      success: true,
      message: 'Bạn đã từ chối giao dịch',
      data: { ref: updated.ref, status: updated.status },
    });
  } catch (error) {
    return sendError(res, 500, 'Lỗi máy chủ khi từ chối giao dịch');
  }
};
