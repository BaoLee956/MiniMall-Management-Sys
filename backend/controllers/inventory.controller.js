import Inventory from '../models/inventory.model.js';
import Product from '../models/product.model.js';

export const importInventory = async (req, res) => {
  try {
    const { productId, batchCode, quantity, costPrice, expirationDate } = req.body;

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

    const populated = await batch.populate('productId', 'name barcode');

    return res.status(201).json({
      success: true,
      message: 'Nhập kho thành công',
      data: populated,
    });
  } catch (error) {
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
      .populate('productId', 'name barcode retailPrice')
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
      .populate('productId', 'name barcode retailPrice')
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
