import mongoose from 'mongoose';

const restockRequestSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Sản phẩm là bắt buộc'],
    },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Người đề xuất là bắt buộc'],
    },
    requestedQuantity: {
      type: Number,
      required: [true, 'Số lượng đề xuất là bắt buộc'],
      min: [1, 'Số lượng đề xuất phải lớn hơn 0'],
      default: 20,
    },
    stockAtRequest: {
      type: Number,
      default: 0,
      min: 0,
    },
    note: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: {
        values: ['PENDING', 'FULFILLED', 'REJECTED'],
        message: 'Trạng thái đề xuất không hợp lệ',
      },
      default: 'PENDING',
    },
    fulfilledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    fulfilledAt: {
      type: Date,
      default: null,
    },
    fulfilledBatchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Inventory',
      default: null,
    },
    fulfilledBatchCode: {
      type: String,
      trim: true,
      default: '',
    },
    resolutionNote: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true }
);

restockRequestSchema.index({ status: 1, createdAt: -1 });
restockRequestSchema.index({ productId: 1, status: 1 });
// Mỗi sản phẩm chỉ có tối đa một đề xuất đang chờ xử lý (chặn gửi trùng đồng thời).
restockRequestSchema.index(
  { productId: 1 },
  { unique: true, partialFilterExpression: { status: 'PENDING' }, name: 'uniq_pending_per_product' }
);

const RestockRequest = mongoose.model('RestockRequest', restockRequestSchema);

export default RestockRequest;
