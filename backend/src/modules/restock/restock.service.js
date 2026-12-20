import mongoose from 'mongoose';
import RestockRequest from './restockRequest.model.js';
import Product from '../product/product.model.js';
import Inventory from '../inventory/inventory.model.js';
import InventoryLog from '../inventory/inventoryLog.model.js';
import { availableStockOf } from '../inventory/inventory.service.js';
import { AppError } from '../../core/errors.js';

const DUPLICATE_PENDING = 'Sản phẩm này đã có đề xuất bổ sung đang chờ Kiểm kho xử lý';

const populateRequest = (query) =>
  query
    .populate('productId', 'name barcode retailPrice minStock')
    .populate('requestedBy', 'username role')
    .populate('fulfilledBy', 'username role');

// Đề xuất không còn PENDING: phân biệt "không tồn tại" (404) với "đã xử lý" (400).
const stateError = async (id) =>
  (await RestockRequest.exists({ _id: id }))
    ? new AppError(400, 'Đề xuất nhập hàng này đã được xử lý trước đó')
    : new AppError(404, 'Không tìm thấy đề xuất nhập hàng');

// Thu ngân báo thiếu hàng tại quầy. Mỗi sản phẩm chỉ có một đề xuất PENDING (có unique index chặn gửi đồng thời).
export const createRequest = async (userId, { productId, requestedQuantity, note }) => {
  const product = await Product.findById(productId);
  if (!product || !product.isActive) {
    throw new AppError(404, 'Sản phẩm không tồn tại hoặc đã ngừng kinh doanh');
  }
  if (await RestockRequest.exists({ productId, status: 'PENDING' })) {
    throw new AppError(409, DUPLICATE_PENDING);
  }

  const defaultQty = Math.max(10, typeof product.minStock === 'number' ? product.minStock * 2 : 20);
  try {
    const request = await RestockRequest.create({
      productId: product._id,
      requestedBy: userId,
      requestedQuantity: requestedQuantity ?? defaultQty,
      stockAtRequest: await availableStockOf(product._id),
      note: note || 'Quầy báo sắp hết / hết hàng',
      status: 'PENDING',
    });
    return populateRequest(RestockRequest.findById(request._id));
  } catch (error) {
    if (error.code === 11000) throw new AppError(409, DUPLICATE_PENDING);
    throw error;
  }
};

export const listRequests = ({ status, productId, limit }) => {
  const filter = {};
  if (typeof status === 'string' && ['PENDING', 'FULFILLED', 'REJECTED'].includes(status.trim())) filter.status = status.trim();
  if (typeof productId === 'string' && productId.trim()) filter.productId = productId.trim();

  return populateRequest(RestockRequest.find(filter))
    .sort({ createdAt: -1 })
    .limit(Math.min(Math.max(parseInt(limit, 10) || 100, 1), 200));
};

// KPI phối hợp Quầy - Kho: số đề xuất theo trạng thái và thời gian đáp ứng trung bình.
export const summary = async () => {
  const [statusCounts, leadTimeAgg] = await Promise.all([
    RestockRequest.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    RestockRequest.aggregate([
      { $match: { status: 'FULFILLED', fulfilledAt: { $ne: null } } },
      { $project: { durationMinutes: { $divide: [{ $subtract: ['$fulfilledAt', '$createdAt'] }, 60000] } } },
      { $group: { _id: null, avgLeadTimeMinutes: { $avg: '$durationMinutes' } } },
    ]),
  ]);

  const countOf = (status) => statusCounts.find((s) => s._id === status)?.count || 0;
  const pendingCount = countOf('PENDING');
  const fulfilledCount = countOf('FULFILLED');
  const rejectedCount = countOf('REJECTED');
  const avg = leadTimeAgg[0]?.avgLeadTimeMinutes;

  return {
    totalRequests: pendingCount + fulfilledCount + rejectedCount,
    pendingCount,
    fulfilledCount,
    rejectedCount,
    avgLeadTimeMinutes: avg ? Math.round(avg * 10) / 10 : 0,
  };
};

// Kiểm kho nhập hàng cho đề xuất: chiếm đề xuất PENDING, tạo lô, ghi thẻ kho trong một transaction.
// Hai người cùng xử lý thì chỉ một người thành công; lỗi tạo lô (trùng mã lô) thì đề xuất vẫn PENDING.
export const fulfillRequest = async (id, userId, { batchCode, quantity, costPrice, expirationDate, resolutionNote }) => {
  let batch;
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const request = await RestockRequest.findOneAndUpdate(
        { _id: id, status: 'PENDING' },
        { $set: { status: 'FULFILLED', fulfilledBy: userId, fulfilledAt: new Date() } },
        { new: true, session }
      ).populate({ path: 'requestedBy', select: 'username', options: { session } });
      if (!request) throw await stateError(id);

      [batch] = await Inventory.create(
        [{ productId: request.productId, batchCode, quantity, costPrice, expirationDate: expirationDate ?? null }],
        { session }
      );

      const note = resolutionNote || `Nhập bổ sung theo đề xuất của ${request.requestedBy?.username || 'thu ngân'}`;
      await InventoryLog.create(
        [
          {
            productId: batch.productId,
            batchId: batch._id,
            batchCode: batch.batchCode,
            action: 'IMPORT',
            quantityChange: quantity,
            previousQty: 0,
            newQty: quantity,
            reason: note,
            performedBy: userId,
          },
        ],
        { session }
      );
      await RestockRequest.updateOne(
        { _id: request._id },
        { $set: { fulfilledBatchId: batch._id, fulfilledBatchCode: batch.batchCode, resolutionNote: note } },
        { session }
      );
    });
  } catch (error) {
    if (error.code === 11000) throw new AppError(409, 'Mã lô hàng đã tồn tại cho sản phẩm này');
    throw error;
  } finally {
    await session.endSession();
  }

  return { request: await populateRequest(RestockRequest.findById(id)), batch };
};

export const rejectRequest = async (id, userId, resolutionNote) => {
  const request = await RestockRequest.findOneAndUpdate(
    { _id: id, status: 'PENDING' },
    { $set: { status: 'REJECTED', fulfilledBy: userId, fulfilledAt: new Date(), resolutionNote } },
    { new: true }
  );
  if (!request) throw await stateError(id);
  return populateRequest(RestockRequest.findById(id));
};
