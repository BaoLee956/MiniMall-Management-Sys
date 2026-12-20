import { z } from 'zod';

const NAME_RULE = 'Tên danh mục phải là chuỗi có ít nhất 2 ký tự';

export const createCategorySchema = z.object({
  name: z.string({ error: NAME_RULE }).trim().min(2, NAME_RULE),
  // Mô tả không phải chuỗi thì bỏ qua (giống hành vi cũ).
  description: z.preprocess((v) => (typeof v === 'string' ? v.trim() : ''), z.string()),
});
