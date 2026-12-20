import { asyncHandler } from '../../core/errors.js';
import { sendSuccess } from '../../core/http.js';
import * as productService from './product.service.js';

export const getAllProducts = asyncHandler(async (req, res) => {
  const products = await productService.listProducts(req.query);
  return sendSuccess(res, 200, 'Lấy danh sách sản phẩm thành công', products);
});

export const createProduct = asyncHandler(async (req, res) => {
  const product = await productService.createProduct(req.body);
  return sendSuccess(res, 201, 'Tạo sản phẩm mới thành công', product);
});

export const updateProduct = asyncHandler(async (req, res) => {
  const product = await productService.updateProduct(req.params.id, req.body);
  return sendSuccess(res, 200, 'Cập nhật sản phẩm thành công', product);
});
