import { z } from 'zod';
import { objectId } from '../../core/validate.js';

const ITEM_RULE = 'Mỗi sản phẩm phải có mã hợp lệ và số lượng là số nguyên lớn hơn 0';

// Giỏ hàng gửi từ quầy. Cùng một sản phẩm xuất hiện nhiều lần thì gộp số lượng,
// kết quả là Map productId -> quantity (giữ thứ tự xuất hiện).
export const cartItems = z
  .array(z.any(), { error: 'Danh sách sản phẩm là bắt buộc' })
  .min(1, 'Danh sách sản phẩm là bắt buộc')
  .pipe(
    z.array(
      z.object(
        {
          productId: z.string({ error: ITEM_RULE }).pipe(objectId(ITEM_RULE)),
          quantity: z.number({ error: ITEM_RULE }).int(ITEM_RULE).positive(ITEM_RULE),
        },
        { error: ITEM_RULE }
      )
    )
  )
  .transform((items) => {
    const merged = new Map();
    for (const { productId, quantity } of items) {
      merged.set(productId, (merged.get(productId) || 0) + quantity);
    }
    return merged;
  });
