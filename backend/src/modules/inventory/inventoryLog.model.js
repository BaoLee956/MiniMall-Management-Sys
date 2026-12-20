import mongoose from 'mongoose';

const inventoryLogSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Sản phẩm là bắt buộc'],
    },
    batchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Inventory',
      required: [true, 'Lô hàng là bắt buộc'],
    },
    batchCode: {
      type: String,
      required: [true, 'Mã lô hàng là bắt buộc'],
      trim: true,
    },
    action: {
      type: String,
      enum: {
        values: ['IMPORT', 'ADJUST', 'DISPOSE'],
        message: 'Loại thao tác kho không hợp lệ',
      },
      required: [true, 'Loại thao tác kho là bắt buộc'],
    },
    quantityChange: {
      type: Number,
      required: [true, 'Số lượng thay đổi là bắt buộc'],
    },
    previousQty: {
      type: Number,
      required: [true, 'Số lượng trước đó là bắt buộc'],
      min: 0,
    },
    newQty: {
      type: Number,
      required: [true, 'Số lượng mới là bắt buộc'],
      min: 0,
    },
    reason: {
      type: String,
      trim: true,
      default: '',
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Người thực hiện là bắt buộc'],
    },
  },
  { timestamps: true }
);

inventoryLogSchema.index({ createdAt: -1 });
inventoryLogSchema.index({ productId: 1, createdAt: -1 });

const InventoryLog = mongoose.model('InventoryLog', inventoryLogSchema);

export default InventoryLog;
