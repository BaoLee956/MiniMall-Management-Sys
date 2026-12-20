import { z } from 'zod';
import { blankToUndefined, idParams, numberLike, objectId, trimmedText } from '../../core/validate.js';
import { batchFields } from '../inventory/inventory.validator.js';

const QTY_RULE = 'Số lượng đề xuất nhập phải là số nguyên lớn hơn 0';
const optionalText = z.preprocess((v) => (typeof v === 'string' && v.trim() ? v.trim() : undefined), z.string().optional());

export const restockIdParams = idParams('ID đề xuất không hợp lệ');

export const createRestockSchema = z.object({
  productId: trimmedText(1, 'Mã sản phẩm là bắt buộc').pipe(objectId('ID sản phẩm không hợp lệ')),
  // Không gửi thì service tự đề xuất số lượng theo định mức tồn.
  requestedQuantity: z.preprocess(
    blankToUndefined,
    z.any().transform(numberLike).pipe(z.number({ error: QTY_RULE }).int(QTY_RULE).positive(QTY_RULE)).optional()
  ),
  note: optionalText,
});

export const fulfillRestockSchema = z.object({
  ...batchFields('Mã lô hàng, số lượng nhập và giá vốn là bắt buộc'),
  resolutionNote: optionalText,
});

export const rejectRestockSchema = z.object({
  resolutionNote: trimmedText(3, 'Vui lòng nhập lý do từ chối đề xuất (ít nhất 3 ký tự)'),
});
