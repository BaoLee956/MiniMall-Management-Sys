import mongoose from 'mongoose';

const paymentSessionSchema = new mongoose.Schema(
  {
    ref: {
      type: String,
      required: [true, 'Mã giao dịch là bắt buộc'],
      unique: true,
      trim: true,
    },
    method: {
      type: String,
      enum: {
        values: ['MOMO', 'BANKING'],
        message: 'Phương thức giao dịch không hợp lệ',
      },
      default: 'MOMO',
    },
    amount: {
      type: Number,
      required: [true, 'Số tiền giao dịch là bắt buộc'],
      min: [0, 'Số tiền giao dịch không được âm'],
    },
    status: {
      type: String,
      enum: {
        values: ['PENDING', 'PAID', 'CANCELLED', 'CONSUMED'],
        message: 'Trạng thái giao dịch không hợp lệ',
      },
      default: 'PENDING',
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    paidAt: {
      type: Date,
      default: null,
    },
    transId: {
      type: String,
      default: '',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
    },
  },
  { timestamps: true }
);

const PaymentSession = mongoose.model('PaymentSession', paymentSessionSchema);

export default PaymentSession;
