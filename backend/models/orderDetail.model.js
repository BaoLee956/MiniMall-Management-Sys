import mongoose from 'mongoose';

const allocationSchema = new mongoose.Schema(
  {
    batchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Inventory',
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, 'Số lượng phân bổ phải lớn hơn 0'],
    },
    costPrice: {
      type: Number,
      required: true,
      min: [0, 'Giá vốn không được âm'],
    },
  },
  { _id: false }
);

const orderDetailSchema = new mongoose.Schema(
  {
    quantity: {
      type: Number,
      required: [true, 'Số lượng là bắt buộc'],
      min: [1, 'Số lượng phải lớn hơn 0'],
    },
    unitPrice: {
      type: Number,
      required: [true, 'Đơn giá là bắt buộc'],
      min: [0, 'Đơn giá không được âm'],
    },
    subTotal: {
      type: Number,
      required: [true, 'Thành tiền là bắt buộc'],
      min: [0, 'Thành tiền không được âm'],
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: [true, 'Hóa đơn là bắt buộc'],
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Sản phẩm là bắt buộc'],
    },
    allocations: {
      type: [allocationSchema],
      default: [],
    },
  },
  { timestamps: false }
);

const OrderDetail = mongoose.model('OrderDetail', orderDetailSchema);

export default OrderDetail;
