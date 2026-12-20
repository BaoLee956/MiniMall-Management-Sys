import { z } from 'zod';
import { idParams, objectId } from '../../core/validate.js';

const REQUIRED = 'Tên sản phẩm (tối thiểu 2 ký tự), giá bán lẻ và danh mục là bắt buộc';
const PRICE_RULE = 'Giá bán lẻ phải là số không âm';
const MIN_STOCK_RULE = 'Ngưỡng tồn tối thiểu phải là số nguyên không âm';

// Chấp nhận số hoặc chuỗi số (form gửi lên), giống Number(...) của code cũ.
const toNumber = (v) => (typeof v === 'string' && v.trim() !== '' ? Number(v) : v);
const price = z.preprocess(toNumber, z.number({ error: PRICE_RULE }).finite(PRICE_RULE).min(0, PRICE_RULE));
const minStock = z.preprocess(toNumber, z.number({ error: MIN_STOCK_RULE }).int(MIN_STOCK_RULE).min(0, MIN_STOCK_RULE));
const emptyToUndefined = (v) => (v === null || v === '' ? undefined : v);

export const productIdParams = idParams('ID sản phẩm không hợp lệ');

export const createProductSchema = z.object({
  barcode: z.preprocess(
    (v) => (typeof v === 'string' ? v.trim() || undefined : v ?? undefined),
    z.string({ error: REQUIRED }).optional()
  ),
  name: z.string({ error: REQUIRED }).trim().min(2, REQUIRED),
  retailPrice: z.any().refine((v) => v !== undefined, REQUIRED).pipe(price),
  categoryId: z.string({ error: REQUIRED }).trim().min(1, REQUIRED),
  minStock: z.preprocess(emptyToUndefined, minStock.optional()),
  imageUrl: z.preprocess((v) => (typeof v === 'string' ? v.trim() : ''), z.string()),
});

export const updateProductSchema = z.object({
  name: z.string({ error: 'Tên sản phẩm phải có ít nhất 2 ký tự' }).trim().min(2, 'Tên sản phẩm phải có ít nhất 2 ký tự').optional(),
  barcode: z
    .string({ error: 'Mã vạch sản phẩm không được để trống' })
    .trim()
    .min(1, 'Mã vạch sản phẩm không được để trống')
    .optional(),
  retailPrice: price.optional(),
  minStock: minStock.optional(),
  categoryId: objectId('ID danh mục không hợp lệ').optional(),
  imageUrl: z.string().trim().optional(),
  isActive: z.boolean({ error: 'Trạng thái kinh doanh (isActive) phải là true hoặc false' }).optional(),
});
