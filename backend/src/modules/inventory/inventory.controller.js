import { asyncHandler } from '../../core/errors.js';
import { sendSuccess } from '../../core/http.js';
import * as inventoryService from './inventory.service.js';

export const importInventory = asyncHandler(async (req, res) => {
  const batch = await inventoryService.importBatch(req.user.id, req.body);
  return sendSuccess(res, 201, 'Nhập kho thành công', batch);
});

export const getExpiringBatches = asyncHandler(async (req, res) => {
  const days = parseInt(req.query.days, 10) || 30;
  const batches = await inventoryService.listExpiringBatches(days);
  return sendSuccess(res, 200, `Danh sách lô hàng sắp hết hạn hoặc đã hết hạn trong ${days} ngày tới`, batches);
});

export const getInventoryByProduct = asyncHandler(async (req, res) => {
  const stock = await inventoryService.getStock(req.query);
  return sendSuccess(res, 200, 'Lấy thông tin tồn kho thành công', stock);
});

export const getLowStockProducts = asyncHandler(async (req, res) => {
  const items = await inventoryService.listLowStock();
  return sendSuccess(res, 200, 'Lấy danh sách cảnh báo tồn kho thấp thành công', items);
});

export const adjustBatch = asyncHandler(async (req, res) => {
  const result = await inventoryService.adjustBatch(req.params.id, req.user.id, req.body);
  return sendSuccess(res, 200, 'Điều chỉnh kiểm kê lô hàng thành công', result);
});

export const disposeBatch = asyncHandler(async (req, res) => {
  const result = await inventoryService.disposeBatch(req.params.id, req.user.id, req.body);
  return sendSuccess(res, 200, 'Xuất hủy lô hàng thành công', result);
});

export const updateMinStock = asyncHandler(async (req, res) => {
  const product = await inventoryService.updateMinStock(req.params.productId, req.body.minStock);
  return sendSuccess(res, 200, 'Cập nhật ngưỡng cảnh báo tồn tối thiểu thành công', product);
});

export const getInventoryLogs = asyncHandler(async (req, res) => {
  const logs = await inventoryService.listLogs(req.query);
  return sendSuccess(res, 200, 'Lấy lịch sử biến động kho thành công', logs);
});
