import Product from './product.model.js';
import Category from '../category/category.model.js';
import Inventory from '../../../models/inventory.model.js';
import { AppError } from '../../core/errors.js';
import { escapeRegex, exactNameRegex, normalizeVietnamese } from '../../shared/utils/text.js';
import { generateUniqueEan13 } from './barcode.js';

const DUPLICATE_NAME = 'Tên sản phẩm đã tồn tại trong hệ thống';
const DUPLICATE_BARCODE = 'Mã vạch sản phẩm đã tồn tại trong hệ thống';
const CATEGORY_POPULATE = ['categoryId', 'name description'];

const duplicateKeyError = (error) =>
  new AppError(409, error.keyPattern?.name ? DUPLICATE_NAME : DUPLICATE_BARCODE);

const ensureCategoryExists = async (categoryId) => {
  if (!(await Category.exists({ _id: categoryId }))) {
    throw new AppError(404, 'Danh mục không tồn tại');
  }
};

// Tồn khả dụng của từng sản phẩm: tổng các lô còn hàng và chưa hết hạn.
export const availableStockByProduct = async (productIds) => {
  const now = new Date();
  const rows = await Inventory.aggregate([
    {
      $match: {
        productId: { $in: productIds },
        quantity: { $gt: 0 },
        $or: [{ expirationDate: null }, { expirationDate: { $gt: now } }],
      },
    },
    { $group: { _id: '$productId', totalStock: { $sum: '$quantity' } } },
  ]);
  return new Map(rows.map((row) => [row._id.toString(), row.totalStock]));
};

const buildListFilter = ({ categoryId, search, barcode, includeInactive }) => {
  const filter = {};
  if (includeInactive !== 'true') filter.isActive = true;
  if (typeof categoryId === 'string' && categoryId.trim()) filter.categoryId = categoryId.trim();
  // Lọc theo mã vạch phải khớp chính xác (dùng cho máy quét).
  if (typeof barcode === 'string' && barcode.trim()) filter.barcode = barcode.trim();

  // Tìm theo tên, có hỗ trợ gõ không dấu; không tìm theo mã vạch.
  if (typeof search === 'string' && search.trim()) {
    const normalized = normalizeVietnamese(search);
    const raw = escapeRegex(search.trim());
    if (normalized) {
      filter.$or = [
        { nameNormalized: { $regex: escapeRegex(normalized), $options: 'i' } },
        { name: { $regex: raw, $options: 'i' } },
      ];
    } else {
      filter.name = { $regex: raw, $options: 'i' };
    }
  }
  return filter;
};

export const listProducts = async (query) => {
  const products = await Product.find(buildListFilter(query))
    .populate(...CATEGORY_POPULATE)
    .sort({ createdAt: -1 });

  if (query.includeStock !== 'true') return products;

  const stockMap = await availableStockByProduct(products.map((p) => p._id));
  return products.map((p) => {
    const obj = p.toObject();
    obj.stock = stockMap.get(p._id.toString()) || 0;
    obj.minStock = typeof obj.minStock === 'number' ? obj.minStock : 10;
    return obj;
  });
};

export const createProduct = async ({ barcode, name, retailPrice, categoryId, minStock, imageUrl }) => {
  if (await Product.exists({ name: exactNameRegex(name) })) {
    throw new AppError(409, DUPLICATE_NAME);
  }
  if (barcode && (await Product.exists({ barcode }))) {
    throw new AppError(409, DUPLICATE_BARCODE);
  }
  await ensureCategoryExists(categoryId);

  try {
    const product = await Product.create({
      barcode: barcode || (await generateUniqueEan13(Product)),
      name,
      nameNormalized: normalizeVietnamese(name),
      retailPrice,
      minStock: minStock ?? 10,
      categoryId,
      imageUrl,
    });
    return await product.populate(...CATEGORY_POPULATE);
  } catch (error) {
    if (error.code === 11000) throw duplicateKeyError(error);
    throw error;
  }
};

export const updateProduct = async (id, changes) => {
  const update = { ...changes };

  if (update.name !== undefined) {
    if (await Product.exists({ _id: { $ne: id }, name: exactNameRegex(update.name) })) {
      throw new AppError(409, DUPLICATE_NAME);
    }
    // findByIdAndUpdate không chạy hook pre('validate') nên phải tự cập nhật tên không dấu.
    update.nameNormalized = normalizeVietnamese(update.name);
  }
  if (update.barcode !== undefined && (await Product.exists({ _id: { $ne: id }, barcode: update.barcode }))) {
    throw new AppError(409, DUPLICATE_BARCODE);
  }
  if (update.categoryId) {
    await ensureCategoryExists(update.categoryId);
  }

  try {
    const product = await Product.findByIdAndUpdate(id, update, { new: true, runValidators: true }).populate(
      ...CATEGORY_POPULATE
    );
    if (!product) {
      throw new AppError(404, 'Sản phẩm không tồn tại');
    }
    return product;
  } catch (error) {
    if (error.code === 11000) throw duplicateKeyError(error);
    throw error;
  }
};
