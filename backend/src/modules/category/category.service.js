import Category from './category.model.js';
import { AppError } from '../../core/errors.js';
import { exactNameRegex } from '../../shared/utils/text.js';

const DUPLICATE_NAME = 'Tên danh mục đã tồn tại trong hệ thống';

export const listCategories = () => Category.find().sort({ createdAt: -1 });

export const createCategory = async ({ name, description }) => {
  if (await Category.exists({ name: exactNameRegex(name) })) {
    throw new AppError(409, DUPLICATE_NAME);
  }
  try {
    return await Category.create({ name, description });
  } catch (error) {
    if (error.code === 11000) throw new AppError(409, DUPLICATE_NAME);
    throw error;
  }
};
