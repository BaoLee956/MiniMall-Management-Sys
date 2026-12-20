import mongoose from 'mongoose';
import Order from './order.model.js';
import OrderDetail from './orderDetail.model.js';
import Inventory from '../inventory/inventory.model.js';
import Product from '../product/product.model.js';
import PaymentSession from '../payment/paymentSession.model.js';
import Counter from '../../shared/models/counter.model.js';
import { AppError } from '../../core/errors.js';
import { vietnamDateStamp, vietnamDayRange } from './vnDate.js';

const CASHIER_FIELDS = ['cashierId', 'username role'];
const DETAIL_PRODUCT_FIELDS = ['productId', 'name barcode retailPrice'];

const loadOrderWithDetails = async (filter) => {
  const order = await Order.findOne(filter).populate(...CASHIER_FIELDS);
  if (!order) return null;
  const details = await OrderDetail.find({ orderId: order._id }).populate(...DETAIL_PRODUCT_FIELDS);
  return { order, details };
};

// Giá bán lấy từ hệ thống tại thời điểm bán, không lấy từ quầy gửi lên.
const priceItems = async (items, session) => {
  const priced = [];
  for (const [productId, quantity] of items) {
    const product = await Product.findById(productId).session(session);
    if (!product) throw new AppError(400, `Sản phẩm với ID ${productId} không tồn tại`);
    if (!product.isActive) throw new AppError(400, `Sản phẩm "${product.name}" đã ngừng kinh doanh`);
    priced.push({
      productId,
      quantity,
      productName: product.name,
      unitPrice: product.retailPrice,
      subTotal: product.retailPrice * quantity,
    });
  }
  return priced;
};

// Trừ kho theo FEFO: lô có hạn dùng sớm nhất trước, lô không có hạn dùng sau cùng; bỏ qua lô đã hết hạn.
// Trả về các phần đã trừ từ từng lô (kèm giá vốn) để tính lãi gộp và hoàn kho khi hủy đơn.
const allocateFefo = async (item, now, session) => {
  const base = { productId: item.productId, quantity: { $gt: 0 } };
  const batches = [
    ...(await Inventory.find({ ...base, expirationDate: { $gt: now } })
      .sort({ expirationDate: 1, importedAt: 1 })
      .session(session)),
    ...(await Inventory.find({ ...base, expirationDate: null }).sort({ importedAt: 1 }).session(session)),
  ];

  const totalStock = batches.reduce((sum, b) => sum + b.quantity, 0);
  if (totalStock < item.quantity) {
    throw new AppError(
      400,
      `Số lượng tồn khả dụng không đủ cho sản phẩm "${item.productName}" (chỉ tính hàng chưa hết hạn). Hiện còn: ${totalStock}, yêu cầu: ${item.quantity}`
    );
  }

  const allocations = [];
  let remaining = item.quantity;
  for (const batch of batches) {
    if (remaining <= 0) break;
    const deduct = Math.min(batch.quantity, remaining);
    const updated = await Inventory.findOneAndUpdate(
      { _id: batch._id, quantity: { $gte: deduct } },
      { $inc: { quantity: -deduct } },
      { session, new: true }
    );
    if (!updated) throw new AppError(400, `Xung đột tồn kho cho sản phẩm "${item.productName}", vui lòng thử lại`);
    allocations.push({ batchId: batch._id, quantity: deduct, costPrice: batch.costPrice });
    remaining -= deduct;
  }
  return allocations;
};

// MOMO và chuyển khoản qua sandbox (mã BANK...) phải có phiên đã được khách xác nhận, đúng phương thức và số tiền.
// Chuyển khoản không qua sandbox (không có mã BANK...) thì thu ngân tự xác nhận như trước.
const verifyPaidSession = async ({ paymentMethod, paymentRef }, totalAmount, session) => {
  const needsSandbox = paymentMethod === 'MOMO' || (paymentMethod === 'BANKING' && paymentRef.startsWith('BANK'));
  if (!needsSandbox) return null;

  if (!paymentRef) throw new AppError(400, 'Thanh toán yêu cầu mã giao dịch đã được khách xác nhận');
  const paid = await PaymentSession.findOne({ ref: paymentRef }).session(session);
  if (!paid || paid.status !== 'PAID') throw new AppError(400, 'Giao dịch chưa được khách xác nhận thanh toán');
  if (paid.method !== paymentMethod) throw new AppError(400, 'Phương thức thanh toán không khớp với phiên giao dịch');
  if (paid.amount !== totalAmount) throw new AppError(400, 'Số tiền giao dịch không khớp với tổng đơn hàng');
  return paid;
};

const cashChange = ({ paymentMethod, amountReceived }, totalAmount) => {
  if (paymentMethod !== 'CASH' || amountReceived === undefined) return {};
  if (amountReceived < totalAmount) {
    throw new AppError(
      400,
      `Số tiền khách đưa (${amountReceived.toLocaleString('vi-VN')} đ) nhỏ hơn tổng tiền thanh toán (${totalAmount.toLocaleString('vi-VN')} đ)`
    );
  }
  return { amountReceived, changeAmount: amountReceived - totalAmount };
};

const nextOrderNo = async (session) => {
  const dateStamp = vietnamDateStamp();
  const counter = await Counter.findOneAndUpdate(
    { _id: `order-${dateStamp}` },
    { $inc: { seq: 1 } },
    { upsert: true, new: true, session }
  );
  return `HD-${dateStamp}-${String(counter.seq).padStart(4, '0')}`;
};

// Tạo hóa đơn: tính tiền, trừ kho FEFO, đối soát thanh toán, cấp số hóa đơn và lưu chi tiết
// trong một transaction. Lỗi ở bất kỳ bước nào thì không có gì được ghi.
// Trả về { replayed: true } khi khóa idempotency đã có hóa đơn (quầy gửi lại).
export const createOrder = async (cashierId, input) => {
  const { paymentMethod, items, idempotencyKey, paymentRef } = input;

  if (idempotencyKey) {
    const existing = await loadOrderWithDetails({ idempotencyKey });
    if (existing) return { ...existing, replayed: true };
  }

  let orderId;
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const now = new Date();
      const pricedItems = await priceItems(items, session);
      const totalAmount = pricedItems.reduce((sum, item) => sum + item.subTotal, 0);

      for (const item of pricedItems) {
        item.allocations = await allocateFefo(item, now, session);
      }

      const paidSession = await verifyPaidSession(input, totalAmount, session);
      const change = cashChange(input, totalAmount);

      const [order] = await Order.create(
        [
          {
            orderNo: await nextOrderNo(session),
            totalAmount,
            paymentMethod,
            cashierId,
            status: 'COMPLETED',
            paymentRef,
            ...change,
            ...(idempotencyKey ? { idempotencyKey } : {}),
          },
        ],
        { session }
      );

      if (paidSession) {
        // Mỗi phiên thanh toán chỉ dùng cho đúng một hóa đơn.
        const consumed = await PaymentSession.findOneAndUpdate(
          { _id: paidSession._id, status: 'PAID' },
          { status: 'CONSUMED', orderId: order._id },
          { session, new: true }
        );
        if (!consumed) throw new AppError(400, 'Giao dịch MoMo đã được sử dụng cho đơn khác');
      }

      await OrderDetail.insertMany(
        pricedItems.map((item) => ({
          orderId: order._id,
          productId: item.productId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          subTotal: item.subTotal,
          allocations: item.allocations,
        })),
        { session }
      );
      orderId = order._id;
    });
  } catch (error) {
    // Hai yêu cầu cùng khóa chạy song song: yêu cầu thua trả lại hóa đơn của yêu cầu thắng.
    if (error.code === 11000 && idempotencyKey) {
      const existing = await loadOrderWithDetails({ idempotencyKey });
      if (existing) return { ...existing, replayed: true };
    }
    throw error;
  } finally {
    await session.endSession();
  }

  return { ...(await loadOrderWithDetails({ _id: orderId })), replayed: false };
};

// Thu ngân chỉ thấy hóa đơn của mình; Admin thấy tất cả, hoặc chỉ của mình khi mine=true.
export const listOrders = (user, { mine, date }) => {
  const { startOfDay, endOfDay } = vietnamDayRange(date);
  const filter = { createdAt: { $gte: startOfDay, $lte: endOfDay } };
  if (user.role === 'Cashier' || (user.role === 'Admin' && mine === 'true')) {
    filter.cashierId = user.id;
  }
  return Order.find(filter).populate(...CASHIER_FIELDS).sort({ createdAt: -1 }).limit(200);
};

// Báo cáo cuối ngày cho Admin: doanh thu, lãi gộp (theo giá vốn từng lô đã trừ), theo phương thức,
// top 5 sản phẩm bán chạy và các hóa đơn đã hủy.
export const dailyReport = async (date) => {
  const { dateStr, startOfDay, endOfDay } = vietnamDayRange(date);
  const createdAt = { $gte: startOfDay, $lte: endOfDay };

  const orders = await Order.find({ createdAt, status: 'COMPLETED' }).populate(...CASHIER_FIELDS).sort({ createdAt: -1 });

  const [orderStats] = await Order.aggregate([
    { $match: { createdAt } },
    {
      $facet: {
        byPaymentMethod: [
          { $match: { status: 'COMPLETED' } },
          { $group: { _id: '$paymentMethod', orders: { $sum: 1 }, amount: { $sum: '$totalAmount' } } },
          { $project: { _id: 0, method: '$_id', orders: 1, amount: 1 } },
          { $sort: { amount: -1 } },
        ],
        cancelledStats: [
          { $match: { status: 'CANCELLED' } },
          { $group: { _id: null, count: { $sum: 1 }, amount: { $sum: '$totalAmount' } } },
        ],
      },
    },
  ]);

  let totalCost = 0;
  let topProducts = [];
  if (orders.length > 0) {
    const [detailStats] = await OrderDetail.aggregate([
      { $match: { orderId: { $in: orders.map((o) => o._id) } } },
      {
        $facet: {
          costSummary: [
            { $unwind: '$allocations' },
            {
              $group: {
                _id: null,
                totalCost: { $sum: { $multiply: ['$allocations.quantity', '$allocations.costPrice'] } },
              },
            },
          ],
          topProducts: [
            { $group: { _id: '$productId', quantity: { $sum: '$quantity' }, revenue: { $sum: '$subTotal' } } },
            { $sort: { quantity: -1, revenue: -1 } },
            { $limit: 5 },
            { $lookup: { from: 'products', localField: '_id', foreignField: '_id', as: 'product' } },
            { $unwind: { path: '$product', preserveNullAndEmptyArrays: true } },
            { $project: { _id: 0, name: { $ifNull: ['$product.name', 'Sản phẩm'] }, quantity: 1, revenue: 1 } },
          ],
        },
      },
    ]);
    totalCost = detailStats?.costSummary?.[0]?.totalCost || 0;
    topProducts = detailStats?.topProducts || [];
  }

  const totalRevenue = orders.reduce((sum, o) => sum + o.totalAmount, 0);
  const cancelledRaw = orderStats?.cancelledStats?.[0];
  return {
    date: dateStr,
    totalRevenue,
    grossProfit: totalRevenue - totalCost,
    totalOrders: orders.length,
    byPaymentMethod: orderStats?.byPaymentMethod || [],
    topProducts,
    cancelled: { count: cancelledRaw?.count || 0, amount: cancelledRaw?.amount || 0 },
    orders,
  };
};

export const getOrder = async (id, user) => {
  const order = await Order.findById(id).populate(...CASHIER_FIELDS).populate('cancelledBy', 'username role');
  if (!order) throw new AppError(404, 'Hóa đơn không tồn tại');

  const ownerId = order.cashierId?._id?.toString() || order.cashierId?.toString();
  if (user.role !== 'Admin' && ownerId !== user.id) {
    throw new AppError(403, 'Bạn không có quyền xem hóa đơn của thu ngân khác');
  }

  const details = await OrderDetail.find({ orderId: id }).populate(...DETAIL_PRODUCT_FIELDS);
  return { order, details };
};

// Hóa đơn cũ (trước khi lưu allocations) không biết đã trừ lô nào:
// cộng vào lô nhập gần nhất, hoặc tạo lô hoàn trả nếu sản phẩm không còn lô nào.
const restockLegacyDetail = async (detail, order, session) => {
  const latestBatch = await Inventory.findOne({ productId: detail.productId }).sort({ importedAt: -1 }).session(session);
  if (latestBatch) {
    await Inventory.findByIdAndUpdate(latestBatch._id, { $inc: { quantity: detail.quantity } }, { session });
    return;
  }
  await Inventory.create(
    [{ productId: detail.productId, batchCode: `HOAN-${order._id}`, quantity: detail.quantity, costPrice: detail.unitPrice }],
    { session }
  );
};

// Admin hủy hóa đơn: đổi trạng thái và hoàn hàng về đúng các lô đã trừ, trong một transaction.
// Điều kiện status COMPLETED trong câu cập nhật đảm bảo một hóa đơn chỉ được hoàn kho một lần.
export const cancelOrder = async (id, userId, cancelReason) => {
  let cancelled;
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const order = await Order.findOneAndUpdate(
        { _id: id, status: 'COMPLETED' },
        { status: 'CANCELLED', cancelReason, cancelledBy: userId, cancelledAt: new Date() },
        { session, new: true }
      );
      if (!order) throw new AppError(400, 'Hóa đơn không tồn tại hoặc đã được hủy trước đó');

      const details = await OrderDetail.find({ orderId: id }).session(session);
      for (const detail of details) {
        if (!detail.allocations?.length) {
          await restockLegacyDetail(detail, order, session);
          continue;
        }
        for (const alloc of detail.allocations) {
          await Inventory.findByIdAndUpdate(alloc.batchId, { $inc: { quantity: alloc.quantity } }, { session });
        }
      }
      cancelled = order;
    });
  } finally {
    await session.endSession();
  }
  return cancelled;
};
