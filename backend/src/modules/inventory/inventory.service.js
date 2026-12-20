import mongoose from 'mongoose';
import Inventory from './inventory.model.js';
import InventoryLog from './inventoryLog.model.js';
import Product from '../product/product.model.js';
import RestockRequest from '../restock/restockRequest.model.js';
import { AppError } from '../../core/errors.js';

const PRODUCT_FIELDS = 'name barcode retailPrice minStock';
const DEFAULT_MIN_STOCK = 10;

// Lô còn dùng được: còn hàng và chưa hết hạn.
export const sellableBatchFilter = (now = new Date()) => ({
  quantity: { $gt: 0 },
  $or: [{ expirationDate: null }, { expirationDate: { $gt: now } }],
});

// Tồn khả dụng theo sản phẩm (Map productId -> số lượng).
export const availableStockByProduct = async (productIds) => {
  const rows = await Inventory.aggregate([
    { $match: { productId: { $in: productIds }, ...sellableBatchFilter() } },
    { $group: { _id: '$productId', totalStock: { $sum: '$quantity' } } },
  ]);
  return new Map(rows.map((row) => [row._id.toString(), row.totalStock]));
};

export const availableStockOf = async (productId) =>
  (await availableStockByProduct([new mongoose.Types.ObjectId(String(productId))])).get(String(productId)) || 0;

export const importBatch = async (userId, { productId, batchCode, quantity, costPrice, expirationDate, reason }) => {
  if (!(await Product.exists({ _id: productId }))) {
    throw new AppError(404, 'Sản phẩm không tồn tại');
  }

  // Tạo lô, ghi thẻ kho và đóng đề xuất trong cùng một transaction: lỗi ở bước nào thì không bước nào được ghi.
  let batch;
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      [batch] = await Inventory.create(
        [{ productId, batchCode, quantity, costPrice, expirationDate: expirationDate ?? null }],
        { session }
      );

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
            reason: reason || 'Nhập kho lô mới',
            performedBy: userId,
          },
        ],
        { session }
      );

      // Lỗi 5 (#22), phương án (a): chỉ tự đóng đề xuất đang chờ khi lô vừa nhập đủ số lượng đề xuất.
      // Nhập thiếu thì đề xuất vẫn chờ, để KPI thời gian đáp ứng phản ánh đúng lúc hàng về đủ.
      await RestockRequest.updateMany(
        { productId: batch.productId, status: 'PENDING', requestedQuantity: { $lte: quantity } },
        {
          status: 'FULFILLED',
          fulfilledBy: userId,
          fulfilledAt: new Date(),
          fulfilledBatchId: batch._id,
          fulfilledBatchCode: batch.batchCode,
          resolutionNote: 'Tự động hoàn tất khi Kiểm kho nhập lô mới đủ số lượng đề xuất',
        },
        { session }
      );
    });
  } catch (error) {
    if (error.code === 11000) throw new AppError(409, 'Mã lô hàng đã tồn tại cho sản phẩm này');
    throw error;
  } finally {
    await session.endSession();
  }

  return batch.populate('productId', 'name barcode');
};

export const listExpiringBatches = (days) => {
  const targetDate = new Date();
  targetDate.setDate(targetDate.getDate() + days);
  return Inventory.find({ expirationDate: { $ne: null, $lte: targetDate }, quantity: { $gt: 0 } })
    .populate('productId', PRODUCT_FIELDS)
    .sort({ expirationDate: 1 });
};

// Danh sách lô theo thứ tự FEFO (lô có hạn sớm nhất trước, lô không có hạn sau cùng) và tổng tồn.
export const getStock = async ({ productId, includeExpired }) => {
  const filter = { quantity: { $gt: 0 } };
  if (typeof productId === 'string' && productId.trim()) filter.productId = productId.trim();
  if (includeExpired !== 'true') filter.$or = sellableBatchFilter().$or;

  const rawBatches = await Inventory.find(filter)
    .populate('productId', PRODUCT_FIELDS)
    .sort({ expirationDate: 1, importedAt: 1 });
  const batches = [
    ...rawBatches.filter((b) => b.expirationDate !== null),
    ...rawBatches.filter((b) => b.expirationDate === null),
  ];
  return { totalStock: batches.reduce((sum, b) => sum + b.quantity, 0), batches };
};

// Sản phẩm đang bán có tồn khả dụng <= định mức tối thiểu, thiếu nhiều nhất lên đầu.
export const listLowStock = async () => {
  const products = await Product.find({ isActive: true }).populate('categoryId', 'name').sort({ name: 1 });
  if (products.length === 0) return [];

  const stockMap = await availableStockByProduct(products.map((p) => p._id));
  return products
    .map((product) => {
      const stock = stockMap.get(product._id.toString()) || 0;
      const minStock = typeof product.minStock === 'number' ? product.minStock : DEFAULT_MIN_STOCK;
      return {
        _id: product._id,
        name: product.name,
        barcode: product.barcode,
        retailPrice: product.retailPrice,
        categoryName: product.categoryId?.name || 'Chưa phân loại',
        stock,
        minStock,
        shortage: Math.max(0, minStock - stock),
        severity: stock === 0 ? 'OUT' : 'LOW',
      };
    })
    .filter((item) => item.stock <= item.minStock)
    .sort((a, b) => a.stock - b.stock || b.shortage - a.shortage);
};

// Đổi số lượng một lô và ghi thẻ kho trong cùng transaction. Nếu có đơn bán trừ kho xen giữa,
// MongoDB báo xung đột ghi và withTransaction chạy lại với số liệu mới (không mất phần trừ của đơn bán).
// computeNewQty nhận tồn hiện tại của lô, trả về tồn mới hoặc ném AppError.
const changeBatchQuantity = async ({ batchId, userId, action, reason, notFoundMessage }, computeNewQty) => {
  const session = await mongoose.startSession();
  let batch;
  let log;
  try {
    await session.withTransaction(async () => {
      const current = await Inventory.findById(batchId).session(session);
      if (!current) throw new AppError(404, notFoundMessage);

      const previousQty = current.quantity;
      const newQty = computeNewQty(previousQty);

      batch = await Inventory.findOneAndUpdate(
        { _id: current._id, quantity: previousQty },
        { $set: { quantity: newQty } },
        { new: true, session }
      );
      if (!batch) {
        // Chốt chặn cuối; thông thường WriteConflict đã khiến transaction chạy lại.
        throw new AppError(409, 'Tồn kho của lô vừa thay đổi, vui lòng tải lại và thử lại');
      }

      [log] = await InventoryLog.create(
        [
          {
            productId: batch.productId,
            batchId: batch._id,
            batchCode: batch.batchCode,
            action,
            quantityChange: newQty - previousQty,
            previousQty,
            newQty,
            reason,
            performedBy: userId,
          },
        ],
        { session }
      );
    });
  } finally {
    await session.endSession();
  }
  return { batch: await batch.populate('productId', 'name barcode'), log };
};

export const adjustBatch = (batchId, userId, { actualQuantity, reason }) =>
  changeBatchQuantity(
    { batchId, userId, action: 'ADJUST', reason, notFoundMessage: 'Không tìm thấy lô hàng cần kiểm kê' },
    (current) => {
      if (actualQuantity === current) {
        throw new AppError(400, 'Số lượng kiểm kê thực tế không thay đổi so với tồn kho hiện tại');
      }
      return actualQuantity;
    }
  );

export const disposeBatch = (batchId, userId, { disposeQuantity, reason }) =>
  changeBatchQuantity(
    { batchId, userId, action: 'DISPOSE', reason, notFoundMessage: 'Không tìm thấy lô hàng cần xuất hủy' },
    (current) => {
      if (current <= 0) throw new AppError(400, 'Lô hàng này đã hết số lượng tồn');
      const qty = disposeQuantity ?? current;
      if (!Number.isInteger(qty) || qty <= 0 || qty > current) {
        throw new AppError(400, `Số lượng xuất hủy phải là số nguyên từ 1 đến ${current}`);
      }
      return current - qty;
    }
  );

export const updateMinStock = async (productId, minStock) => {
  const product = await Product.findByIdAndUpdate(productId, { minStock }, { new: true, runValidators: true }).populate(
    'categoryId',
    'name'
  );
  if (!product) throw new AppError(404, 'Sản phẩm không tồn tại');
  return product;
};

export const listLogs = ({ action, productId, limit }) => {
  const filter = {};
  if (typeof action === 'string' && ['IMPORT', 'ADJUST', 'DISPOSE'].includes(action.trim())) filter.action = action.trim();
  if (typeof productId === 'string' && productId.trim()) filter.productId = productId.trim();

  return InventoryLog.find(filter)
    .populate('productId', 'name barcode')
    .populate('performedBy', 'username role')
    .sort({ createdAt: -1 })
    .limit(Math.min(Math.max(parseInt(limit, 10) || 50, 1), 200));
};
