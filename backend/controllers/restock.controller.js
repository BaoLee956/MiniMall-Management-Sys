import mongoose from 'mongoose';
import RestockRequest from '../models/restockRequest.model.js';
import Product from '../src/modules/product/product.model.js';
import Inventory from '../models/inventory.model.js';
import InventoryLog from '../models/inventoryLog.model.js';

export const createRestockRequest = async (req, res) => {
  try {
    const { productId, requestedQuantity, note } = req.body;

    if (typeof productId !== 'string' || !productId.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Mã sản phẩm là bắt buộc',
        data: null,
      });
    }

    const cleanProductId = productId.trim();
    const product = await Product.findById(cleanProductId);
    if (!product || !product.isActive) {
      return res.status(404).json({
        success: false,
        message: 'Sản phẩm không tồn tại hoặc đã ngừng kinh doanh',
        data: null,
      });
    }

    const existingPending = await RestockRequest.findOne({
      productId: cleanProductId,
      status: 'PENDING',
    });
    if (existingPending) {
      return res.status(409).json({
        success: false,
        message: 'Sản phẩm này đã có đề xuất bổ sung đang chờ Kiểm kho xử lý',
        data: null,
      });
    }

    const defaultQty = Math.max(10, typeof product.minStock === 'number' ? product.minStock * 2 : 20);
    const parsedQty =
      requestedQuantity === undefined || requestedQuantity === null || requestedQuantity === ''
        ? defaultQty
        : Number(requestedQuantity);

    if (!Number.isInteger(parsedQty) || parsedQty <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Số lượng đề xuất nhập phải là số nguyên lớn hơn 0',
        data: null,
      });
    }

    const now = new Date();
    const stockAgg = await Inventory.aggregate([
      {
        $match: {
          productId: product._id,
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
    const stockAtRequest = stockAgg[0]?.totalStock || 0;

    const request = await RestockRequest.create({
      productId: product._id,
      requestedBy: req.user.id,
      requestedQuantity: parsedQty,
      stockAtRequest,
      note: typeof note === 'string' && note.trim() ? note.trim() : 'Quầy báo sắp hết / hết hàng',
      status: 'PENDING',
    });

    const populated = await RestockRequest.findById(request._id)
      .populate('productId', 'name barcode retailPrice minStock')
      .populate('requestedBy', 'username role')
      .populate('fulfilledBy', 'username role');

    return res.status(201).json({
      success: true,
      message: 'Đã gửi đề xuất nhập hàng tới Kiểm kho thành công',
      data: populated,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Sản phẩm này đã có đề xuất bổ sung đang chờ Kiểm kho xử lý',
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
      message: 'Lỗi máy chủ, không thể gửi đề xuất nhập hàng',
      data: null,
    });
  }
};

export const getRestockRequests = async (req, res) => {
  try {
    const { status, productId, limit } = req.query;
    const filter = {};

    if (typeof status === 'string' && ['PENDING', 'FULFILLED', 'REJECTED'].includes(status.trim())) {
      filter.status = status.trim();
    }
    if (typeof productId === 'string' && productId.trim()) {
      filter.productId = productId.trim();
    }

    const parsedLimit = Math.min(Math.max(parseInt(limit, 10) || 100, 1), 200);

    const requests = await RestockRequest.find(filter)
      .populate('productId', 'name barcode retailPrice minStock')
      .populate('requestedBy', 'username role')
      .populate('fulfilledBy', 'username role')
      .sort({ createdAt: -1 })
      .limit(parsedLimit);

    return res.status(200).json({
      success: true,
      message: 'Lấy danh sách đề xuất nhập hàng thành công',
      data: requests,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ, không thể lấy danh sách đề xuất nhập hàng',
      data: null,
    });
  }
};

export const getRestockSummary = async (req, res) => {
  try {
    const [statusCounts, leadTimeAgg] = await Promise.all([
      RestockRequest.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ]),
      RestockRequest.aggregate([
        {
          $match: {
            status: 'FULFILLED',
            fulfilledAt: { $ne: null },
          },
        },
        {
          $project: {
            durationMinutes: {
              $divide: [{ $subtract: ['$fulfilledAt', '$createdAt'] }, 60000],
            },
          },
        },
        {
          $group: {
            _id: null,
            avgLeadTimeMinutes: { $avg: '$durationMinutes' },
          },
        },
      ]),
    ]);

    const countMap = new Map(statusCounts.map((s) => [s._id, s.count]));
    const pendingCount = countMap.get('PENDING') || 0;
    const fulfilledCount = countMap.get('FULFILLED') || 0;
    const rejectedCount = countMap.get('REJECTED') || 0;
    const avgLeadTimeMinutes = leadTimeAgg[0]?.avgLeadTimeMinutes
      ? Math.round(leadTimeAgg[0].avgLeadTimeMinutes * 10) / 10
      : 0;

    return res.status(200).json({
      success: true,
      message: 'Lấy thống kê phối hợp Quầy - Kho thành công',
      data: {
        totalRequests: pendingCount + fulfilledCount + rejectedCount,
        pendingCount,
        fulfilledCount,
        rejectedCount,
        avgLeadTimeMinutes,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ, không thể thống kê đề xuất nhập hàng',
      data: null,
    });
  }
};

export const fulfillRestockRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { batchCode, quantity, costPrice, expirationDate, resolutionNote } = req.body;

    if (
      typeof batchCode !== 'string' ||
      !batchCode.trim() ||
      quantity === undefined ||
      costPrice === undefined
    ) {
      return res.status(400).json({
        success: false,
        message: 'Mã lô hàng, số lượng nhập và giá vốn là bắt buộc',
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

    const now = new Date();
    let fulfilledId = null;
    let batch = null;
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        // Chỉ một yêu cầu chuyển được đề xuất từ PENDING sang FULFILLED.
        const requestDoc = await RestockRequest.findOneAndUpdate(
          { _id: id, status: 'PENDING' },
          { $set: { status: 'FULFILLED', fulfilledBy: req.user.id, fulfilledAt: now } },
          { new: true, session }
        ).populate({ path: 'requestedBy', select: 'username', options: { session } });

        if (!requestDoc) {
          const exists = await RestockRequest.exists({ _id: id }).session(session);
          throw new RestockStateError(exists ? 400 : 404);
        }

        [batch] = await Inventory.create(
          [
            {
              productId: requestDoc.productId,
              batchCode: batchCode.trim(),
              quantity: parsedQuantity,
              costPrice: parsedCostPrice,
              expirationDate: parsedExpiration,
            },
          ],
          { session }
        );

        const cleanNote =
          typeof resolutionNote === 'string' && resolutionNote.trim()
            ? resolutionNote.trim()
            : `Nhập bổ sung theo đề xuất của ${requestDoc.requestedBy?.username || 'thu ngân'}`;

        await InventoryLog.create(
          [
            {
              productId: batch.productId,
              batchId: batch._id,
              batchCode: batch.batchCode,
              action: 'IMPORT',
              quantityChange: parsedQuantity,
              previousQty: 0,
              newQty: parsedQuantity,
              reason: cleanNote,
              performedBy: req.user.id,
            },
          ],
          { session }
        );

        await RestockRequest.updateOne(
          { _id: requestDoc._id },
          {
            $set: {
              fulfilledBatchId: batch._id,
              fulfilledBatchCode: batch.batchCode,
              resolutionNote: cleanNote,
            },
          },
          { session }
        );
        fulfilledId = requestDoc._id;
      });
    } finally {
      await session.endSession();
    }

    const populatedRequest = await RestockRequest.findById(fulfilledId)
      .populate('productId', 'name barcode retailPrice minStock')
      .populate('requestedBy', 'username role')
      .populate('fulfilledBy', 'username role');

    return res.status(200).json({
      success: true,
      message: 'Đã nhập hàng và hoàn tất đề xuất từ quầy',
      data: {
        request: populatedRequest,
        batch,
      },
    });
  } catch (error) {
    if (error instanceof RestockStateError) {
      return res.status(error.status).json({
        success: false,
        message: error.message,
        data: null,
      });
    }
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Mã lô hàng đã tồn tại cho sản phẩm này',
        data: null,
      });
    }
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'ID đề xuất không hợp lệ',
        data: null,
      });
    }
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ, không thể xử lý đề xuất nhập hàng',
      data: null,
    });
  }
};

export const rejectRestockRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { resolutionNote } = req.body;

    if (typeof resolutionNote !== 'string' || resolutionNote.trim().length < 3) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập lý do từ chối đề xuất (ít nhất 3 ký tự)',
        data: null,
      });
    }

    // Chỉ một yêu cầu chuyển được đề xuất từ PENDING sang REJECTED.
    const requestDoc = await RestockRequest.findOneAndUpdate(
      { _id: id, status: 'PENDING' },
      {
        $set: {
          status: 'REJECTED',
          fulfilledBy: req.user.id,
          fulfilledAt: new Date(),
          resolutionNote: resolutionNote.trim(),
        },
      },
      { new: true }
    );
    if (!requestDoc) {
      const error = new RestockStateError((await RestockRequest.exists({ _id: id })) ? 400 : 404);
      return res.status(error.status).json({
        success: false,
        message: error.message,
        data: null,
      });
    }

    const populatedRequest = await RestockRequest.findById(requestDoc._id)
      .populate('productId', 'name barcode retailPrice minStock')
      .populate('requestedBy', 'username role')
      .populate('fulfilledBy', 'username role');

    return res.status(200).json({
      success: true,
      message: 'Đã từ chối đề xuất nhập hàng',
      data: populatedRequest,
    });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'ID đề xuất không hợp lệ',
        data: null,
      });
    }
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ, không thể từ chối đề xuất nhập hàng',
      data: null,
    });
  }
};

class RestockStateError extends Error {
  constructor(status) {
    super(status === 404 ? 'Không tìm thấy đề xuất nhập hàng' : 'Đề xuất nhập hàng này đã được xử lý trước đó');
    this.status = status;
  }
}
