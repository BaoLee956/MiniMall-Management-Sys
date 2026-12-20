import { asyncHandler } from '../../core/errors.js';
import { sendSuccess } from '../../core/http.js';
import * as restockService from './restock.service.js';

export const createRestockRequest = asyncHandler(async (req, res) => {
  const request = await restockService.createRequest(req.user.id, req.body);
  return sendSuccess(res, 201, 'Đã gửi đề xuất nhập hàng tới Kiểm kho thành công', request);
});

export const getRestockRequests = asyncHandler(async (req, res) => {
  const requests = await restockService.listRequests(req.query);
  return sendSuccess(res, 200, 'Lấy danh sách đề xuất nhập hàng thành công', requests);
});

export const getRestockSummary = asyncHandler(async (req, res) => {
  const data = await restockService.summary();
  return sendSuccess(res, 200, 'Lấy thống kê phối hợp Quầy - Kho thành công', data);
});

export const fulfillRestockRequest = asyncHandler(async (req, res) => {
  const result = await restockService.fulfillRequest(req.params.id, req.user.id, req.body);
  return sendSuccess(res, 200, 'Đã nhập hàng và hoàn tất đề xuất từ quầy', result);
});

export const rejectRestockRequest = asyncHandler(async (req, res) => {
  const request = await restockService.rejectRequest(req.params.id, req.user.id, req.body.resolutionNote);
  return sendSuccess(res, 200, 'Đã từ chối đề xuất nhập hàng', request);
});
