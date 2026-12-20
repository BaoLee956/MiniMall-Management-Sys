import { asyncHandler } from '../../core/errors.js';
import { sendSuccess } from '../../core/http.js';
import * as paymentService from './payment.service.js';

export const createMomoSession = asyncHandler(async (req, res) => {
  const data = await paymentService.createSession(req.user.id, req.body);
  return sendSuccess(res, 201, `Tạo phiên thanh toán ${data.method} mô phỏng thành công`, data);
});

export const getSessionStatus = asyncHandler(async (req, res) => {
  const data = await paymentService.getStatus(req.params.ref, req.user);
  return sendSuccess(res, 200, 'Lấy trạng thái giao dịch thành công', data);
});

export const cancelSession = asyncHandler(async (req, res) => {
  const data = await paymentService.cancelSession(req.params.ref, req.user);
  return sendSuccess(res, 200, 'Đã hủy giao dịch', data);
});

export const getSandboxSession = asyncHandler(async (req, res) => {
  const data = await paymentService.getSandboxView(req.params.ref);
  return sendSuccess(res, 200, 'Lấy thông tin giao dịch thành công', data);
});

export const sandboxPay = asyncHandler(async (req, res) => {
  const data = await paymentService.sandboxPay(req.params.ref, req.body || {});
  return sendSuccess(res, 200, 'Thanh toán thành công', data);
});

export const sandboxDecline = asyncHandler(async (req, res) => {
  const data = await paymentService.sandboxDecline(req.params.ref);
  return sendSuccess(res, 200, 'Bạn đã từ chối giao dịch', data);
});
