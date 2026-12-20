import mongoose from 'mongoose';

const orderSchema = new mongoose.Schema(
  {
    orderNo: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    totalAmount: {
      type: Number,
      required: [true, 'Tổng tiền là bắt buộc'],
      min: [0, 'Tổng tiền không được âm'],
    },
    paymentMethod: {
      type: String,
      required: [true, 'Phương thức thanh toán là bắt buộc'],
      enum: {
        values: ['CASH', 'BANKING', 'MOMO'],
        message: 'Phương thức thanh toán không hợp lệ',
      },
    },
    paymentRef: {
      type: String,
      default: '',
      trim: true,
    },
    amountReceived: {
      type: Number,
      default: null,
      min: [0, 'Số tiền khách đưa không được âm'],
    },
    changeAmount: {
      type: Number,
      default: null,
      min: [0, 'Tiền thối không được âm'],
    },
    status: {
      type: String,
      enum: {
        values: ['COMPLETED', 'CANCELLED'],
        message: 'Trạng thái đơn hàng không hợp lệ',
      },
      default: 'COMPLETED',
    },
    cashierId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Thu ngân là bắt buộc'],
    },
    idempotencyKey: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    cancelReason: {
      type: String,
      default: '',
      trim: true,
    },
    cancelledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

const Order = mongoose.model('Order', orderSchema);

export default Order;
