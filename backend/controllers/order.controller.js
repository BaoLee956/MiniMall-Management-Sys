import mongoose from 'mongoose';
import Order from '../models/order.model.js';
import OrderDetail from '../models/orderDetail.model.js';
import Inventory from '../src/modules/inventory/inventory.model.js';
import Product from '../src/modules/product/product.model.js';
import PaymentSession from '../models/paymentSession.model.js';
import Counter from '../src/shared/models/counter.model.js';

const ALLOWED_PAYMENT_METHODS = ['CASH', 'BANKING', 'MOMO'];
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

const getVietnamDateStamp = (date = new Date()) =>
  new Date(date.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10).replace(/-/g, '');

const resolveVietnamDayRange = (dateQuery) => {
  let dateStr;
  if (dateQuery !== undefined && dateQuery !== '') {
    if (typeof dateQuery !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateQuery)) {
      return { error: 'Định dạng ngày không hợp lệ. Vui lòng dùng định dạng YYYY-MM-DD' };
    }
    dateStr = dateQuery;
  } else {
    dateStr = new Date(Date.now() + VN_OFFSET_MS).toISOString().slice(0, 10);
  }

  const startOfDay = new Date(`${dateStr}T00:00:00.000+07:00`);
  const endOfDay = new Date(`${dateStr}T23:59:59.999+07:00`);

  if (isNaN(startOfDay.getTime()) || isNaN(endOfDay.getTime())) {
    return { error: 'Ngày không hợp lệ' };
  }

  return { dateStr, startOfDay, endOfDay };
};

export const createOrder = async (req, res) => {
  const { paymentMethod, items, idempotencyKey, paymentRef, amountReceived } = req.body;
  const cashierId = req.user?.id;

  if (!cashierId) {
    return res.status(401).json({
      success: false,
      message: 'Không xác định được thông tin thu ngân',
      data: null,
    });
  }

  if (typeof paymentMethod !== 'string' || !ALLOWED_PAYMENT_METHODS.includes(paymentMethod)) {
    return res.status(400).json({
      success: false,
      message: 'Phương thức thanh toán không hợp lệ',
      data: null,
    });
  }

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Danh sách sản phẩm là bắt buộc',
      data: null,
    });
  }

  const cleanIdempotencyKey =
    typeof idempotencyKey === 'string' && idempotencyKey.trim()
      ? idempotencyKey.trim()
      : null;

  const cleanPaymentRef =
    typeof paymentRef === 'string' && paymentRef.trim() ? paymentRef.trim() : '';

  const hasAmountReceived = amountReceived !== undefined && amountReceived !== null && amountReceived !== '';
  let parsedAmountReceived = null;
  if (hasAmountReceived) {
    parsedAmountReceived = Number(amountReceived);
    if (!Number.isFinite(parsedAmountReceived) || parsedAmountReceived < 0) {
      return res.status(400).json({
        success: false,
        message: 'Số tiền khách đưa không hợp lệ',
        data: null,
      });
    }
  }

  if (cleanIdempotencyKey) {
    const existingOrder = await Order.findOne({ idempotencyKey: cleanIdempotencyKey }).populate(
      'cashierId',
      'username role'
    );
    if (existingOrder) {
      const existingDetails = await OrderDetail.find({ orderId: existingOrder._id }).populate(
        'productId',
        'name barcode retailPrice'
      );
      return res.status(200).json({
        success: true,
        message: 'Hóa đơn đã được ghi nhận trước đó',
        data: { order: existingOrder, details: existingDetails },
      });
    }
  }

  const mergedMap = new Map();
  for (const rawItem of items) {
    if (
      !rawItem ||
      typeof rawItem.productId !== 'string' ||
      !mongoose.Types.ObjectId.isValid(rawItem.productId) ||
      !Number.isInteger(rawItem.quantity) ||
      rawItem.quantity <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: 'Mỗi sản phẩm phải có mã hợp lệ và số lượng là số nguyên lớn hơn 0',
        data: null,
      });
    }
    const prevQty = mergedMap.get(rawItem.productId) || 0;
    mergedMap.set(rawItem.productId, prevQty + rawItem.quantity);
  }

  const normalizedItems = Array.from(mergedMap.entries()).map(([productId, quantity]) => ({
    productId,
    quantity,
  }));

  const session = await mongoose.startSession();

  try {
    let createdOrder;
    const now = new Date();

    await session.withTransaction(async () => {
      let totalAmount = 0;

      for (const item of normalizedItems) {
        const product = await Product.findById(item.productId).session(session);
        if (!product || !product.isActive) {
          throw new Error(
            product
              ? `Sản phẩm "${product.name}" đã ngừng kinh doanh`
              : `Sản phẩm với ID ${item.productId} không tồn tại`
          );
        }

        item.productName = product.name;
        item.unitPrice = product.retailPrice;
        item.subTotal = product.retailPrice * item.quantity;
        totalAmount += item.subTotal;
      }

      for (const item of normalizedItems) {
        let remainingQty = item.quantity;

        const expiringBatches = await Inventory.find({
          productId: item.productId,
          quantity: { $gt: 0 },
          expirationDate: { $gt: now },
        })
          .sort({ expirationDate: 1, importedAt: 1 })
          .session(session);

        const noExpiryBatches = await Inventory.find({
          productId: item.productId,
          quantity: { $gt: 0 },
          expirationDate: null,
        })
          .sort({ importedAt: 1 })
          .session(session);

        const batches = [...expiringBatches, ...noExpiryBatches];
        const totalStock = batches.reduce((sum, b) => sum + b.quantity, 0);

        if (totalStock < remainingQty) {
          throw new Error(
            `Số lượng tồn khả dụng không đủ cho sản phẩm "${item.productName}" (chỉ tính hàng chưa hết hạn). Hiện còn: ${totalStock}, yêu cầu: ${remainingQty}`
          );
        }

        item.allocations = [];

        for (const batch of batches) {
          if (remainingQty <= 0) break;

          const deduct = Math.min(batch.quantity, remainingQty);
          const updatedBatch = await Inventory.findOneAndUpdate(
            { _id: batch._id, quantity: { $gte: deduct } },
            { $inc: { quantity: -deduct } },
            { session, new: true }
          );

          if (!updatedBatch) {
            throw new Error(`Xung đột tồn kho cho sản phẩm "${item.productName}", vui lòng thử lại`);
          }

          item.allocations.push({
            batchId: batch._id,
            quantity: deduct,
            costPrice: batch.costPrice,
          });
          remainingQty -= deduct;
        }
      }

      let momoSession = null;
      const requiresSandboxVerification =
        paymentMethod === 'MOMO' ||
        (paymentMethod === 'BANKING' && cleanPaymentRef.startsWith('BANK'));

      if (requiresSandboxVerification) {
        if (!cleanPaymentRef) {
          throw new Error('Thanh toán yêu cầu mã giao dịch đã được khách xác nhận');
        }
        momoSession = await PaymentSession.findOne({ ref: cleanPaymentRef }).session(session);
        if (!momoSession || momoSession.status !== 'PAID') {
          throw new Error('Giao dịch chưa được khách xác nhận thanh toán');
        }
        if (momoSession.method !== paymentMethod) {
          throw new Error('Phương thức thanh toán không khớp với phiên giao dịch');
        }
        if (momoSession.amount !== totalAmount) {
          throw new Error('Số tiền giao dịch không khớp với tổng đơn hàng');
        }
      }

      let computedChangeAmount = null;
      if (paymentMethod === 'CASH' && parsedAmountReceived !== null) {
        if (parsedAmountReceived < totalAmount) {
          throw new Error(
            `Số tiền khách đưa (${parsedAmountReceived.toLocaleString('vi-VN')} đ) nhỏ hơn tổng tiền thanh toán (${totalAmount.toLocaleString('vi-VN')} đ)`
          );
        }
        computedChangeAmount = parsedAmountReceived - totalAmount;
      }

      const dateStamp = getVietnamDateStamp();
      const counter = await Counter.findOneAndUpdate(
        { _id: `order-${dateStamp}` },
        { $inc: { seq: 1 } },
        { upsert: true, new: true, session }
      );
      const orderNo = `HD-${dateStamp}-${String(counter.seq).padStart(4, '0')}`;

      const orderPayload = {
        orderNo,
        totalAmount,
        paymentMethod,
        cashierId,
        status: 'COMPLETED',
        paymentRef: cleanPaymentRef,
        ...(parsedAmountReceived !== null && paymentMethod === 'CASH'
          ? { amountReceived: parsedAmountReceived, changeAmount: computedChangeAmount }
          : {}),
      };
      if (cleanIdempotencyKey) {
        orderPayload.idempotencyKey = cleanIdempotencyKey;
      }

      const [order] = await Order.create([orderPayload], { session });

      if (momoSession) {
        const consumed = await PaymentSession.findOneAndUpdate(
          { _id: momoSession._id, status: 'PAID' },
          { status: 'CONSUMED', orderId: order._id },
          { session, new: true }
        );
        if (!consumed) {
          throw new Error('Giao dịch MoMo đã được sử dụng cho đơn khác');
        }
      }

      const orderDetailDocs = normalizedItems.map((item) => ({
        orderId: order._id,
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        subTotal: item.subTotal,
        allocations: item.allocations,
      }));

      await OrderDetail.insertMany(orderDetailDocs, { session });

      createdOrder = order;
    });

    const populatedOrder = await Order.findById(createdOrder._id).populate(
      'cashierId',
      'username role'
    );
    const details = await OrderDetail.find({ orderId: createdOrder._id }).populate(
      'productId',
      'name barcode retailPrice'
    );

    return res.status(201).json({
      success: true,
      message: 'Tạo hóa đơn thành công',
      data: { order: populatedOrder, details },
    });
  } catch (error) {
    if (error.code === 11000 && cleanIdempotencyKey) {
      const existingOrder = await Order.findOne({ idempotencyKey: cleanIdempotencyKey }).populate(
        'cashierId',
        'username role'
      );
      if (existingOrder) {
        const existingDetails = await OrderDetail.find({ orderId: existingOrder._id }).populate(
          'productId',
          'name barcode retailPrice'
        );
        return res.status(200).json({
          success: true,
          message: 'Hóa đơn đã được ghi nhận trước đó',
          data: { order: existingOrder, details: existingDetails },
        });
      }
    }

    return res.status(400).json({
      success: false,
      message: error.message || 'Lỗi máy chủ, không thể tạo hóa đơn',
      data: null,
    });
  } finally {
    session.endSession();
  }
};

export const getOrders = async (req, res) => {
  try {
    const { mine, date } = req.query;
    const range = resolveVietnamDayRange(date);
    if (range.error) {
      return res.status(400).json({
        success: false,
        message: range.error,
        data: null,
      });
    }

    const filter = {
      createdAt: { $gte: range.startOfDay, $lte: range.endOfDay },
    };

    if (req.user.role === 'Cashier') {
      filter.cashierId = req.user.id;
    } else if (req.user.role === 'Admin' && mine === 'true') {
      filter.cashierId = req.user.id;
    }

    const orders = await Order.find(filter)
      .populate('cashierId', 'username role')
      .sort({ createdAt: -1 })
      .limit(200);

    return res.status(200).json({
      success: true,
      message: 'Lấy danh sách hóa đơn thành công',
      data: orders,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ, không thể lấy danh sách hóa đơn',
      data: null,
    });
  }
};

export const getDailyOrders = async (req, res) => {
  try {
    const range = resolveVietnamDayRange(req.query.date);
    if (range.error) {
      return res.status(400).json({
        success: false,
        message: range.error,
        data: null,
      });
    }
    const { dateStr, startOfDay, endOfDay } = range;

    const dateRangeFilter = { $gte: startOfDay, $lte: endOfDay };

    const orders = await Order.find({
      createdAt: dateRangeFilter,
      status: 'COMPLETED',
    })
      .populate('cashierId', 'username role')
      .sort({ createdAt: -1 });

    const [orderStats] = await Order.aggregate([
      { $match: { createdAt: dateRangeFilter } },
      {
        $facet: {
          byPaymentMethod: [
            { $match: { status: 'COMPLETED' } },
            {
              $group: {
                _id: '$paymentMethod',
                orders: { $sum: 1 },
                amount: { $sum: '$totalAmount' },
              },
            },
            { $project: { _id: 0, method: '$_id', orders: 1, amount: 1 } },
            { $sort: { amount: -1 } },
          ],
          cancelledStats: [
            { $match: { status: 'CANCELLED' } },
            {
              $group: {
                _id: null,
                count: { $sum: 1 },
                amount: { $sum: '$totalAmount' },
              },
            },
          ],
        },
      },
    ]);

    const completedOrderIds = orders.map((o) => o._id);
    let totalCost = 0;
    let topProducts = [];

    if (completedOrderIds.length > 0) {
      const [detailStats] = await OrderDetail.aggregate([
        { $match: { orderId: { $in: completedOrderIds } } },
        {
          $facet: {
            costSummary: [
              { $unwind: '$allocations' },
              {
                $group: {
                  _id: null,
                  totalCost: {
                    $sum: {
                      $multiply: ['$allocations.quantity', '$allocations.costPrice'],
                    },
                  },
                },
              },
            ],
            topProducts: [
              {
                $group: {
                  _id: '$productId',
                  quantity: { $sum: '$quantity' },
                  revenue: { $sum: '$subTotal' },
                },
              },
              { $sort: { quantity: -1, revenue: -1 } },
              { $limit: 5 },
              {
                $lookup: {
                  from: 'products',
                  localField: '_id',
                  foreignField: '_id',
                  as: 'product',
                },
              },
              { $unwind: { path: '$product', preserveNullAndEmptyArrays: true } },
              {
                $project: {
                  _id: 0,
                  name: { $ifNull: ['$product.name', 'Sản phẩm'] },
                  quantity: 1,
                  revenue: 1,
                },
              },
            ],
          },
        },
      ]);

      totalCost = detailStats?.costSummary?.[0]?.totalCost || 0;
      topProducts = detailStats?.topProducts || [];
    }

    const totalRevenue = orders.reduce((sum, o) => sum + o.totalAmount, 0);
    const grossProfit = totalRevenue - totalCost;
    const byPaymentMethod = orderStats?.byPaymentMethod || [];
    const cancelledRaw = orderStats?.cancelledStats?.[0];
    const cancelled = {
      count: cancelledRaw?.count || 0,
      amount: cancelledRaw?.amount || 0,
    };

    return res.status(200).json({
      success: true,
      message: `Danh sách hóa đơn ngày ${dateStr}`,
      data: {
        date: dateStr,
        totalRevenue,
        grossProfit,
        totalOrders: orders.length,
        byPaymentMethod,
        topProducts,
        cancelled,
        orders,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ, không thể lấy danh sách hóa đơn trong ngày',
      data: null,
    });
  }
};

export const getOrderById = async (req, res) => {
  try {
    const { id } = req.params;

    const order = await Order.findById(id)
      .populate('cashierId', 'username role')
      .populate('cancelledBy', 'username role');

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Hóa đơn không tồn tại',
        data: null,
      });
    }

    const orderCashierId = order.cashierId?._id?.toString() || order.cashierId?.toString();
    if (req.user.role !== 'Admin' && orderCashierId !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Bạn không có quyền xem hóa đơn của thu ngân khác',
        data: null,
      });
    }

    const details = await OrderDetail.find({ orderId: id }).populate(
      'productId',
      'name barcode retailPrice'
    );

    return res.status(200).json({
      success: true,
      message: 'Lấy chi tiết hóa đơn thành công',
      data: { order, details },
    });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'ID hóa đơn không hợp lệ',
        data: null,
      });
    }
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ, không thể lấy chi tiết hóa đơn',
      data: null,
    });
  }
};

export const cancelOrder = async (req, res) => {
  const { id } = req.params;
  const { cancelReason } = req.body;

  if (typeof cancelReason !== 'string' || !cancelReason.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Vui lòng nhập lý do hủy hóa đơn',
      data: null,
    });
  }

  const session = await mongoose.startSession();

  try {
    let updatedOrder;

    await session.withTransaction(async () => {
      const order = await Order.findOneAndUpdate(
        { _id: id, status: 'COMPLETED' },
        {
          status: 'CANCELLED',
          cancelReason: cancelReason.trim(),
          cancelledBy: req.user.id,
          cancelledAt: new Date(),
        },
        { session, new: true }
      );

      if (!order) {
        throw new Error('Hóa đơn không tồn tại hoặc đã được hủy trước đó');
      }

      const details = await OrderDetail.find({ orderId: id }).session(session);

      for (const detail of details) {
        if (detail.allocations && detail.allocations.length > 0) {
          for (const alloc of detail.allocations) {
            await Inventory.findByIdAndUpdate(
              alloc.batchId,
              { $inc: { quantity: alloc.quantity } },
              { session }
            );
          }
        } else {
          const latestBatch = await Inventory.findOne({ productId: detail.productId })
            .sort({ importedAt: -1 })
            .session(session);

          if (latestBatch) {
            await Inventory.findByIdAndUpdate(
              latestBatch._id,
              { $inc: { quantity: detail.quantity } },
              { session }
            );
          } else {
            await Inventory.create(
              [
                {
                  productId: detail.productId,
                  batchCode: `HOAN-${order._id}`,
                  quantity: detail.quantity,
                  costPrice: detail.unitPrice,
                },
              ],
              { session }
            );
          }
        }
      }

      updatedOrder = order;
    });

    return res.status(200).json({
      success: true,
      message: 'Hủy hóa đơn và hoàn trả tồn kho đúng lô thành công',
      data: updatedOrder,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message || 'Lỗi máy chủ, không thể hủy hóa đơn',
      data: null,
    });
  } finally {
    session.endSession();
  }
};
