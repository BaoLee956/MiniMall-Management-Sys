import { z } from 'zod';
import { blankToUndefined, idParams, numberLike } from '../../core/validate.js';
import { cartItems } from './cart.validator.js';

export const PAYMENT_METHODS = ['CASH', 'BANKING', 'MOMO'];

const trimmedOr = (fallback) =>
  z.preprocess((v) => (typeof v === 'string' && v.trim() ? v.trim() : fallback), z.string().nullable());

export const orderIdParams = idParams('ID hóa đơn không hợp lệ');

export const createOrderSchema = z.object({
  paymentMethod: z.enum(PAYMENT_METHODS, { error: 'Phương thức thanh toán không hợp lệ' }),
  items: cartItems,
  // Không bắt buộc. Quầy gửi lại cùng khóa khi mạng chập chờn thì nhận lại đúng hóa đơn đã tạo.
  idempotencyKey: trimmedOr(null),
  // Mã phiên sandbox (MOMO..., BANK...) đã được khách xác nhận.
  paymentRef: trimmedOr(''),
  // Chỉ dùng cho tiền mặt, để tính tiền thối.
  amountReceived: z.preprocess(
    blankToUndefined,
    z
      .any()
      .transform(numberLike)
      .pipe(
        z
          .number({ error: 'Số tiền khách đưa không hợp lệ' })
          .finite('Số tiền khách đưa không hợp lệ')
          .min(0, 'Số tiền khách đưa không hợp lệ')
      )
      .optional()
  ),
});

export const cancelOrderSchema = z.object({
  cancelReason: z.string({ error: 'Vui lòng nhập lý do hủy hóa đơn' }).trim().min(1, 'Vui lòng nhập lý do hủy hóa đơn'),
});
