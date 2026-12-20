import { z } from 'zod';
import { blankToUndefined, idParams, numberLike, objectId, trimmedText } from '../../core/validate.js';

// Các trường mô tả một lô hàng mới: dùng chung cho nhập kho và xử lý đề xuất nhập hàng.
export const batchFields = (requiredMessage) => ({
  batchCode: trimmedText(1, requiredMessage),
  quantity: z
    .any()
    .refine((v) => v !== undefined, requiredMessage)
    .transform(numberLike)
    .pipe(
      z
        .number({ error: 'Số lượng nhập kho phải là số nguyên lớn hơn 0' })
        .int('Số lượng nhập kho phải là số nguyên lớn hơn 0')
        .positive('Số lượng nhập kho phải là số nguyên lớn hơn 0')
    ),
  costPrice: z
    .any()
    .refine((v) => v !== undefined, requiredMessage)
    .transform(numberLike)
    .pipe(z.number({ error: 'Giá nhập phải là số không âm' }).finite('Giá nhập phải là số không âm').min(0, 'Giá nhập phải là số không âm')),
  // Không bắt buộc; nếu có thì phải là ngày hợp lệ và còn hạn.
  expirationDate: z.preprocess(
    blankToUndefined,
    z
      .any()
      .transform((v) => new Date(v))
      .refine((d) => !Number.isNaN(d.getTime()), 'Ngày hết hạn không hợp lệ')
      .refine((d) => d > new Date(), 'Không thể nhập kho lô hàng đã hết hạn sử dụng')
      .optional()
  ),
});

const optionalText = z.preprocess((v) => (typeof v === 'string' && v.trim() ? v.trim() : undefined), z.string().optional());

const IMPORT_REQUIRED = 'Mã sản phẩm, mã lô hàng, số lượng và giá nhập là bắt buộc';

export const importSchema = z.object({
  productId: trimmedText(1, IMPORT_REQUIRED).pipe(objectId('ID sản phẩm không hợp lệ')),
  ...batchFields(IMPORT_REQUIRED),
  reason: optionalText,
});

export const batchIdParams = idParams('ID lô hàng không hợp lệ');

export const adjustSchema = z.object({
  actualQuantity: z
    .any()
    .transform((v) => (v === null || v === undefined ? NaN : numberLike(v)))
    .pipe(
      z
        .number({ error: 'Số lượng kiểm kê thực tế phải là số nguyên không âm' })
        .int('Số lượng kiểm kê thực tế phải là số nguyên không âm')
        .min(0, 'Số lượng kiểm kê thực tế phải là số nguyên không âm')
    ),
  reason: trimmedText(3, 'Vui lòng nhập lý do điều chỉnh kiểm kê (ít nhất 3 ký tự)'),
});

export const disposeSchema = z.object({
  reason: trimmedText(3, 'Vui lòng nhập lý do xuất hủy hàng hóa (ít nhất 3 ký tự)'),
  // Không gửi số lượng thì hủy toàn bộ lô; giới hạn trên phụ thuộc tồn hiện tại nên kiểm tra ở service.
  disposeQuantity: z.preprocess(blankToUndefined, z.any().transform(numberLike).optional()),
});

export const productIdParams = z.object({ productId: objectId('ID sản phẩm không hợp lệ') });

export const minStockSchema = z.object({
  minStock: z
    .any()
    .transform((v) => (v === null || v === undefined ? NaN : numberLike(v)))
    .pipe(
      z
        .number({ error: 'Ngưỡng cảnh báo tồn tối thiểu phải là số nguyên không âm' })
        .int('Ngưỡng cảnh báo tồn tối thiểu phải là số nguyên không âm')
        .min(0, 'Ngưỡng cảnh báo tồn tối thiểu phải là số nguyên không âm')
    ),
});
