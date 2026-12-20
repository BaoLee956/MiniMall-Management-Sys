import Product from '../models/product.model.js';
import Category from '../models/category.model.js';
import Inventory from '../models/inventory.model.js';
import { generateUniqueEan13 } from '../src/shared/utils/barcode.js';
import { normalizeVietnamese } from '../src/shared/utils/text.js';

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const getAllProducts = async (req, res) => {
  try {
    const { categoryId, search, barcode, includeInactive, includeStock } = req.query;

    const filter = {};

    if (includeInactive !== 'true') {
      filter.isActive = true;
    }

    if (typeof categoryId === 'string' && categoryId.trim()) {
      filter.categoryId = categoryId.trim();
    }

    if (typeof barcode === 'string' && barcode.trim()) {
      filter.barcode = barcode.trim();
    }

    if (typeof search === 'string' && search.trim()) {
      const normalizedQuery = normalizeVietnamese(search);
      const safeRaw = escapeRegex(search.trim());
      if (normalizedQuery) {
        const safeNormalized = escapeRegex(normalizedQuery);
        filter.$or = [
          { nameNormalized: { $regex: safeNormalized, $options: 'i' } },
          { name: { $regex: safeRaw, $options: 'i' } },
        ];
      } else {
        filter.name = { $regex: safeRaw, $options: 'i' };
      }
    }

    const products = await Product.find(filter)
      .populate('categoryId', 'name description')
      .sort({ createdAt: -1 });

    let responseData = products;

    if (includeStock === 'true' && products.length > 0) {
      const productIds = products.map((p) => p._id);
      const now = new Date();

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

      const stockMap = new Map(
        stockAgg.map((entry) => [entry._id.toString(), entry.totalStock])
      );

      responseData = products.map((p) => {
        const obj = p.toObject();
        obj.stock = stockMap.get(p._id.toString()) || 0;
        obj.minStock = typeof obj.minStock === 'number' ? obj.minStock : 10;
        return obj;
      });
    } else if (includeStock === 'true') {
      responseData = [];
    }

    return res.status(200).json({
      success: true,
      message: 'Lấy danh sách sản phẩm thành công',
      data: responseData,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ, không thể lấy danh sách sản phẩm',
      data: null,
    });
  }
};

export const createProduct = async (req, res) => {
  try {
    const { barcode, name, retailPrice, categoryId, imageUrl, minStock } = req.body;

    const hasBarcode = typeof barcode === 'string' && barcode.trim() !== '';

    if (
      (barcode !== undefined && barcode !== null && typeof barcode !== 'string') ||
      typeof name !== 'string' ||
      name.trim().length < 2 ||
      retailPrice === undefined ||
      typeof categoryId !== 'string' ||
      !categoryId.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: 'Tên sản phẩm (tối thiểu 2 ký tự), giá bán lẻ và danh mục là bắt buộc',
        data: null,
      });
    }

    const cleanName = name.trim();
    const duplicateName = await Product.findOne({
      name: { $regex: `^${escapeRegex(cleanName)}$`, $options: 'i' },
    });
    if (duplicateName) {
      return res.status(409).json({
        success: false,
        message: 'Tên sản phẩm đã tồn tại trong hệ thống',
        data: null,
      });
    }

    if (hasBarcode) {
      const duplicateBarcode = await Product.findOne({ barcode: barcode.trim() });
      if (duplicateBarcode) {
        return res.status(409).json({
          success: false,
          message: 'Mã vạch sản phẩm đã tồn tại trong hệ thống',
          data: null,
        });
      }
    }

    const parsedPrice = Number(retailPrice);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      return res.status(400).json({
        success: false,
        message: 'Giá bán lẻ phải là số không âm',
        data: null,
      });
    }

    let parsedMinStock = 10;
    if (minStock !== undefined && minStock !== null && minStock !== '') {
      parsedMinStock = Number(minStock);
      if (!Number.isInteger(parsedMinStock) || parsedMinStock < 0) {
        return res.status(400).json({
          success: false,
          message: 'Ngưỡng tồn tối thiểu phải là số nguyên không âm',
          data: null,
        });
      }
    }

    const categoryExists = await Category.findById(categoryId.trim());
    if (!categoryExists) {
      return res.status(404).json({
        success: false,
        message: 'Danh mục không tồn tại',
        data: null,
      });
    }

    const finalBarcode = hasBarcode ? barcode.trim() : await generateUniqueEan13(Product);

    const product = await Product.create({
      barcode: finalBarcode,
      name: cleanName,
      nameNormalized: normalizeVietnamese(cleanName),
      retailPrice: parsedPrice,
      minStock: parsedMinStock,
      categoryId: categoryId.trim(),
      imageUrl: typeof imageUrl === 'string' ? imageUrl.trim() : '',
    });

    const populated = await product.populate('categoryId', 'name description');

    return res.status(201).json({
      success: true,
      message: 'Tạo sản phẩm mới thành công',
      data: populated,
    });
  } catch (error) {
    if (error.code === 11000) {
      const isNameDup = Boolean(error.keyPattern?.name);
      return res.status(409).json({
        success: false,
        message: isNameDup
          ? 'Tên sản phẩm đã tồn tại trong hệ thống'
          : 'Mã vạch sản phẩm đã tồn tại trong hệ thống',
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
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ, không thể tạo sản phẩm',
      data: null,
    });
  }
};

export const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;

    const allowedFields = ['name', 'retailPrice', 'categoryId', 'imageUrl', 'isActive', 'barcode', 'minStock'];
    const updateData = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updateData[field] =
          typeof req.body[field] === 'string' ? req.body[field].trim() : req.body[field];
      }
    }

    if (updateData.name !== undefined) {
      if (typeof updateData.name !== 'string' || updateData.name.length < 2) {
        return res.status(400).json({
          success: false,
          message: 'Tên sản phẩm phải có ít nhất 2 ký tự',
          data: null,
        });
      }
      const duplicateName = await Product.findOne({
        _id: { $ne: id },
        name: { $regex: `^${escapeRegex(updateData.name)}$`, $options: 'i' },
      });
      if (duplicateName) {
        return res.status(409).json({
          success: false,
          message: 'Tên sản phẩm đã tồn tại trong hệ thống',
          data: null,
        });
      }
      updateData.nameNormalized = normalizeVietnamese(updateData.name);
    }

    if (updateData.barcode !== undefined) {
      if (typeof updateData.barcode !== 'string' || !updateData.barcode) {
        return res.status(400).json({
          success: false,
          message: 'Mã vạch sản phẩm không được để trống',
          data: null,
        });
      }
      const duplicateBarcode = await Product.findOne({
        _id: { $ne: id },
        barcode: updateData.barcode,
      });
      if (duplicateBarcode) {
        return res.status(409).json({
          success: false,
          message: 'Mã vạch sản phẩm đã tồn tại trong hệ thống',
          data: null,
        });
      }
    }

    if (updateData.minStock !== undefined) {
      const parsedMin = Number(updateData.minStock);
      if (!Number.isInteger(parsedMin) || parsedMin < 0) {
        return res.status(400).json({
          success: false,
          message: 'Ngưỡng tồn tối thiểu phải là số nguyên không âm',
          data: null,
        });
      }
      updateData.minStock = parsedMin;
    }

    if (updateData.categoryId) {
      const categoryExists = await Category.findById(updateData.categoryId);
      if (!categoryExists) {
        return res.status(404).json({
          success: false,
          message: 'Danh mục không tồn tại',
          data: null,
        });
      }
    }

    const product = await Product.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    }).populate('categoryId', 'name description');

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Sản phẩm không tồn tại',
        data: null,
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Cập nhật sản phẩm thành công',
      data: product,
    });
  } catch (error) {
    if (error.code === 11000) {
      const isNameDup = Boolean(error.keyPattern?.name);
      return res.status(409).json({
        success: false,
        message: isNameDup
          ? 'Tên sản phẩm đã tồn tại trong hệ thống'
          : 'Mã vạch sản phẩm đã tồn tại trong hệ thống',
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
      message: 'Lỗi máy chủ, không thể cập nhật sản phẩm',
      data: null,
    });
  }
};
