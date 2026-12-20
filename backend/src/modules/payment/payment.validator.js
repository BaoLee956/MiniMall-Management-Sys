import { z } from 'zod';
import { cartItems } from '../order/cart.validator.js';

export const SANDBOX_METHODS = ['MOMO', 'BANKING'];
const REF_PATTERN = /^(MOMO|BANK)[0-9A-F]{8}$/;

export const refParams = z.object({
  ref: z.string().regex(REF_PATTERN, 'Mã giao dịch không hợp lệ'),
});

export const createSessionSchema = z.object({
  method: z.enum(SANDBOX_METHODS, { error: 'Phương thức thanh toán sandbox không hợp lệ' }).default('MOMO'),
  items: cartItems,
});
