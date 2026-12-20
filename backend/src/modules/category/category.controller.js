import { asyncHandler } from '../../core/errors.js';
import { sendSuccess } from '../../core/http.js';
import * as categoryService from './category.service.js';

export const getAllCategories = asyncHandler(async (req, res) => {
  const categories = await categoryService.listCategories();
  return sendSuccess(res, 200, 'Lấy danh sách danh mục thành công', categories);
});

export const createCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.createCategory(req.body);
  return sendSuccess(res, 201, 'Tạo danh mục mới thành công', category);
});
