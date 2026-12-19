import Category from '../models/category.model.js';

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const getAllCategories = async (req, res) => {
  try {
    const categories = await Category.find().sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      message: 'Lấy danh sách danh mục thành công',
      data: categories,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ, không thể lấy danh sách danh mục',
      data: null,
    });
  }
};

export const createCategory = async (req, res) => {
  try {
    const { name, description } = req.body;

    if (typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Tên danh mục phải là chuỗi có ít nhất 2 ký tự',
        data: null,
      });
    }

    const cleanName = name.trim();
    const duplicate = await Category.findOne({
      name: { $regex: `^${escapeRegex(cleanName)}$`, $options: 'i' },
    });
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: 'Tên danh mục đã tồn tại trong hệ thống',
        data: null,
      });
    }

    const category = await Category.create({
      name: cleanName,
      description: typeof description === 'string' ? description.trim() : '',
    });

    return res.status(201).json({
      success: true,
      message: 'Tạo danh mục mới thành công',
      data: category,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Tên danh mục đã tồn tại trong hệ thống',
        data: null,
      });
    }
    if (error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        message: Object.values(error.errors).map((e) => e.message).join(', '),
        data: null,
      });
    }
    return res.status(500).json({
      success: false,
      message: 'Lỗi máy chủ, không thể tạo danh mục',
      data: null,
    });
  }
};
