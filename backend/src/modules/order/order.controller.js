import { asyncHandler } from '../../core/errors.js';
import { sendSuccess } from '../../core/http.js';
import * as orderService from './order.service.js';

export const createOrder = asyncHandler(async (req, res) => {
  const { order, details, replayed } = await orderService.createOrder(req.user.id, req.body);
  return replayed
    ? sendSuccess(res, 200, 'Hóa đơn đã được ghi nhận trước đó', { order, details })
    : sendSuccess(res, 201, 'Tạo hóa đơn thành công', { order, details });
});

export const getOrders = asyncHandler(async (req, res) => {
  const orders = await orderService.listOrders(req.user, req.query);
  return sendSuccess(res, 200, 'Lấy danh sách hóa đơn thành công', orders);
});

export const getDailyOrders = asyncHandler(async (req, res) => {
  const report = await orderService.dailyReport(req.query.date);
  return sendSuccess(res, 200, `Danh sách hóa đơn ngày ${report.date}`, report);
});

export const getOrderById = asyncHandler(async (req, res) => {
  const data = await orderService.getOrder(req.params.id, req.user);
  return sendSuccess(res, 200, 'Lấy chi tiết hóa đơn thành công', data);
});

export const cancelOrder = asyncHandler(async (req, res) => {
  const order = await orderService.cancelOrder(req.params.id, req.user.id, req.body.cancelReason);
  return sendSuccess(res, 200, 'Hủy hóa đơn và hoàn trả tồn kho đúng lô thành công', order);
});
