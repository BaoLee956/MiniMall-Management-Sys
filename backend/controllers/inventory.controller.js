import mongoose from 'mongoose';
import Inventory from '../models/inventory.model.js';
import InventoryLog from '../models/inventoryLog.model.js';
import Product from '../src/modules/product/product.model.js';
import RestockRequest from '../models/restockRequest.model.js';

export const importInventory = async (req, res) => {
  try {
    const { productId, batchCode, quantity, costPrice, expirationDate, reason } = req.body;

    if (
      typeof productId !== 'string' ||
      !productId.trim() ||
      typeof batchCode !== 'string' ||
      !batchCode.trim() ||
      quantity === undefined ||
      costPrice === undefined
    ) {
      return res.status(400).json({
        success: false,
        message: 'Mã sản phẩm, mã lô hàng, số lượng và giá nhập là bắt buộc',
        data: null,
      });
    }

    const parsedQuantity = Number(quantity);
    if (!Number.isInteger(parsedQuantity) || parsedQuantity <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Số lượng nhập kho phải là số nguyên lớn hơn 0',
        data: null,
      });
    }

    const parsedCostPrice = Number(costPrice);
    if (!Number.isFinite(parsedCostPrice) || parsedCostPrice < 0) {
      return res.status(400).json({
        success: false,
        message: 'Giá nhập phải là số không âm',
        data: null,
      });
    }

    let parsedExpiration = null;
    if (expirationDate !== undefined && expirationDate !== null && expirationDate !== '') {
      parsedExpiration = new Date(expirationDate);
      if (isNaN(parsedExpiration.getTime())) {
        return res.status(400).json({
          success: false,
          message: 'Ngày hết hạn không hợp lệ',
          data: null,
        });
      }
      if (parsedExpiration <= new Date()) {
        return res.status(400).json({
          success: false,
          message: 'Không thể nhập kho lô hàng đã hết hạn sử dụng',
          data: null,
        });
      }
    }

    const productExists = await Product.findById(productId.trim());
    if (!productExists) {
      return res.status(404).json({
        success: false,
        message: 'Sản phẩm không tồn tại',
        data: null,
      });
    }

    const batch = await Inventory.create({
      productId: productId.trim(),
      batchCode: batchCode.trim(),
      quantity: parsedQuantity,
      costPrice: parsedCostPrice,
      expirationDate: parsedExpiration,
    });

    await InventoryLog.create({
      productId: batch.productId,
      batchId: batch._id,
      batchCode: batch.batchCode,
      action: 'IMPORT',
      quantityChange: parsedQuantity,
      previousQty: 0,
      newQty: parsedQuantity,
      reason: typeof reason === 'string' && reason.trim() ? reason.trim() : 'Nhập kho lô mới',
      performedBy: req.user.id,
    });

    await RestockRequest.updateMany(
      { productId: batch.productId, status: 'PENDING' },
      {
        status: 'FULFILLED',
        fulfilledBy: req.user.id,
        fulfilledAt: new Date(),
        fulfilledBatchId: batch._id,
        fulfilledBatchCode: batch.batchCode,
        resolutionNote: 'Tự động hoàn tất khi Kiểm kho nhập lô mới',
      }
    );

    const populated = await batch.populate('productId', 'name barcode');

    return res.status(201).json({
      success: true,
      message: 'Nhập kho thành công',
      data: populated,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Mã lô hàng đã tồn tại cho sản phẩm này',
        data: null,
      });
    }
    if (error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        message: Object.values(error.errors).map((e) => e.message).join(', '),
        data: null,
      });
    }
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'ID sản phẩm không hợp lệ',
        data: null,
      });
    }
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ, không thể thực hiện nhập kho',
      data: null,
    });
  }
};

export const getExpiringBatches = async (req, res) => {
  try {
    const days = parseInt(req.query.days, 10) || 30;
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + days);

    const batches = await Inventory.find({
      expirationDate: { $ne: null, $lte: targetDate },
      quantity: { $gt: 0 },
    })
      .populate('productId', 'name barcode retailPrice minStock')
      .sort({ expirationDate: 1 });

    return res.status(200).json({
      success: true,
      message: `Danh sách lô hàng sắp hết hạn hoặc đã hết hạn trong ${days} ngày tới`,
      data: batches,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ, không thể lấy danh sách lô hàng sắp hết hạn',
      data: null,
    });
  }
};

export const getInventoryByProduct = async (req, res) => {
  try {
    const { productId, includeExpired } = req.query;
    const now = new Date();

    const filter = { quantity: { $gt: 0 } };
    if (typeof productId === 'string' && productId.trim()) {
      filter.productId = productId.trim();
    }

    if (includeExpired !== 'true') {
      filter.$or = [{ expirationDate: null }, { expirationDate: { $gt: now } }];
    }

    const rawBatches = await Inventory.find(filter)
      .populate('productId', 'name barcode retailPrice minStock')
      .sort({ expirationDate: 1, importedAt: 1 });

    const expiringFirst = rawBatches.filter((b) => b.expirationDate !== null);
    const noExpiryLast = rawBatches.filter((b) => b.expirationDate === null);
    const batches = [...expiringFirst, ...noExpiryLast];

    const totalStock = batches.reduce((sum, b) => sum + b.quantity, 0);

    return res.status(200).json({
      success: true,
      message: 'Lấy thông tin tồn kho thành công',
      data: { totalStock, batches },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ, không thể lấy thông tin tồn kho',
      data: null,
    });
  }
};

export const getLowStockProducts = async (req, res) => {
  try {
    const products = await Product.find({ isActive: true })
      .populate('categoryId', 'name')
      .sort({ name: 1 });

    if (products.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'Lấy danh sách cảnh báo tồn kho thấp thành công',
        data: [],
      });
    }

    const now = new Date();
    const productIds = products.map((p) => p._id);

    const stockAgg = await Inventory.aggregate([
      {
        $match: {
          productId: { $in: productIds },
          quantity: { $gt: 0 },
          $or: [{ expirationDate: null }, { expirationDate: { $gt: now } }],
        },
      },
      {
        $group: {
          _id: '$productId',
          totalStock: { $sum: '$quantity' },
        },
      },
    ]);

    const stockMap = new Map(stockAgg.map((entry) => [entry._id.toString(), entry.totalStock]));

    const lowStockItems = products
      .map((product) => {
        const stock = stockMap.get(product._id.toString()) || 0;
        const minStock = typeof product.minStock === 'number' ? product.minStock : 10;
        const shortage = Math.max(0, minStock - stock);
        return {
          _id: product._id,
          name: product.name,
          barcode: product.barcode,
          retailPrice: product.retailPrice,
          categoryName: product.categoryId?.name || 'Chưa phân loại',
          stock,
          minStock,
          shortage,
          severity: stock === 0 ? 'OUT' : 'LOW',
        };
      })
      .filter((item) => item.stock <= item.minStock)
      .sort((a, b) => {
        if (a.stock !== b.stock) return a.stock - b.stock;
        return b.shortage - a.shortage;
      });

    return res.status(200).json({
      success: true,
      message: 'Lấy danh sách cảnh báo tồn kho thấp thành công',
      data: lowStockItems,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ, không thể lấy cảnh báo tồn kho thấp',
      data: null,
    });
  }
};

export const adjustBatch = async (req, res) => {
  try {
    const { id } = req.params;
    const { actualQuantity, reason } = req.body;

    const parsedActual = Number(actualQuantity);
    if (actualQuantity === undefined || actualQuantity === null || !Number.isInteger(parsedActual) || parsedActual < 0) {
      return res.status(400).json({
        success: false,
        message: 'Số lượng kiểm kê thực tế phải là số nguyên không âm',
        data: null,
      });
    }

    if (typeof reason !== 'string' || reason.trim().length < 3) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập lý do điều chỉnh kiểm kê (ít nhất 3 ký tự)',
        data: null,
      });
    }

    // Đọc lô, cập nhật và ghi thẻ kho trong một transaction: nếu có đơn bán trừ kho xen giữa,
    // MongoDB báo xung đột ghi và withTransaction chạy lại với số liệu mới.
    const { batch, log } = await changeBatchQuantity(id, req.user.id, 'ADJUST', reason.trim(), (current) => {
      if (parsedActual === current) {
        throw new BatchChangeError(400, 'Số lượng kiểm kê thực tế không thay đổi so với tồn kho hiện tại');
      }
      return parsedActual;
    }, 'Không tìm thấy lô hàng cần kiểm kê');

    const populatedBatch = await batch.populate('productId', 'name barcode');

    return res.status(200).json({
      success: true,
      message: 'Điều chỉnh kiểm kê lô hàng thành công',
      data: {
        batch: populatedBatch,
        log,
      },
    });
  } catch (error) {
    if (error instanceof BatchChangeError) {
      return res.status(error.status).json({
        success: false,
        message: error.message,
        data: null,
      });
    }
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'ID lô hàng không hợp lệ',
        data: null,
      });
    }
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ, không thể điều chỉnh kiểm kê',
      data: null,
    });
  }
};

export const disposeBatch = async (req, res) => {
  try {
    const { id } = req.params;
    const { disposeQuantity, reason } = req.body;

    if (typeof reason !== 'string' || reason.trim().length < 3) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập lý do xuất hủy hàng hóa (ít nhất 3 ký tự)',
        data: null,
      });
    }

    const { batch, log } = await changeBatchQuantity(id, req.user.id, 'DISPOSE', reason.trim(), (current) => {
      if (current <= 0) {
        throw new BatchChangeError(400, 'Lô hàng này đã hết số lượng tồn');
      }
      const qtyToDispose =
        disposeQuantity === undefined || disposeQuantity === null || disposeQuantity === ''
          ? current
          : Number(disposeQuantity);
      if (!Number.isInteger(qtyToDispose) || qtyToDispose <= 0 || qtyToDispose > current) {
        throw new BatchChangeError(400, `Số lượng xuất hủy phải là số nguyên từ 1 đến ${current}`);
      }
      return current - qtyToDispose;
    }, 'Không tìm thấy lô hàng cần xuất hủy');

    const populatedBatch = await batch.populate('productId', 'name barcode');

    return res.status(200).json({
      success: true,
      message: 'Xuất hủy lô hàng thành công',
      data: {
        batch: populatedBatch,
        log,
      },
    });
  } catch (error) {
    if (error instanceof BatchChangeError) {
      return res.status(error.status).json({
        success: false,
        message: error.message,
        data: null,
      });
    }
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'ID lô hàng không hợp lệ',
        data: null,
      });
    }
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ, không thể xuất hủy lô hàng',
      data: null,
    });
  }
};

export const updateMinStock = async (req, res) => {
  try {
    const { productId } = req.params;
    const { minStock } = req.body;

    const parsedMinStock = Number(minStock);
    if (minStock === undefined || minStock === null || !Number.isInteger(parsedMinStock) || parsedMinStock < 0) {
      return res.status(400).json({
        success: false,
        message: 'Ngưỡng cảnh báo tồn tối thiểu phải là số nguyên không âm',
        data: null,
      });
    }

    const product = await Product.findByIdAndUpdate(
      productId,
      { minStock: parsedMinStock },
      { new: true, runValidators: true }
    ).populate('categoryId', 'name');

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Sản phẩm không tồn tại',
        data: null,
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Cập nhật ngưỡng cảnh báo tồn tối thiểu thành công',
      data: product,
    });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'ID sản phẩm không hợp lệ',
        data: null,
      });
    }
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ, không thể cập nhật ngưỡng tồn tối thiểu',
      data: null,
    });
  }
};

export const getInventoryLogs = async (req, res) => {
  try {
    const { action, productId, limit } = req.query;
    const filter = {};

    if (typeof action === 'string' && ['IMPORT', 'ADJUST', 'DISPOSE'].includes(action.trim())) {
      filter.action = action.trim();
    }
    if (typeof productId === 'string' && productId.trim()) {
      filter.productId = productId.trim();
    }

    const parsedLimit = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 200);

    const logs = await InventoryLog.find(filter)
      .populate('productId', 'name barcode')
      .populate('performedBy', 'username role')
      .sort({ createdAt: -1 })
      .limit(parsedLimit);

    return res.status(200).json({
      success: true,
      message: 'Lấy lịch sử biến động kho thành công',
      data: logs,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ, không thể lấy lịch sử biến động kho',
      data: null,
    });
  }
};

class BatchChangeError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Đổi số lượng một lô (kiểm kê / xuất hủy) và ghi thẻ kho trong cùng transaction.
// computeNewQty nhận tồn hiện tại của lô, trả về tồn mới hoặc ném BatchChangeError.
const changeBatchQuantity = async (batchId, userId, action, reason, computeNewQty, notFoundMessage) => {
  const session = await mongoose.startSession();
  let batch;
  let log;
  try {
    await session.withTransaction(async () => {
      const current = await Inventory.findById(batchId).session(session);
      if (!current) {
        throw new BatchChangeError(404, notFoundMessage);
      }
      const previousQty = current.quantity;
      const newQty = computeNewQty(previousQty);

      batch = await Inventory.findOneAndUpdate(
        { _id: current._id, quantity: previousQty },
        { $set: { quantity: newQty } },
        { new: true, session }
      );
      if (!batch) {
        // Thông thường MongoDB báo WriteConflict và withTransaction tự chạy lại;
        // nhánh này chỉ là chốt chặn cuối nếu tồn vẫn lệch.
        throw new BatchChangeError(409, 'Tồn kho của lô vừa thay đổi, vui lòng tải lại và thử lại');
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
  return { batch, log };
};
