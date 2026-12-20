import request from 'supertest';
import app from '../../src/app.js';
import { authHeader } from './factory.js';

const DAY_MS = 24 * 60 * 60 * 1000;
let seq = 0;

export const daysFromNow = (days) => new Date(Date.now() + days * DAY_MS).toISOString();

// Tạo danh mục + sản phẩm qua API bằng tài khoản Admin, trả về sản phẩm vừa tạo.
export const createProductViaApi = async (admin, overrides = {}) => {
  seq += 1;
  const headers = authHeader(admin);
  const category = await request(app)
    .post('/api/categories')
    .set(headers)
    .send({ name: `Danh mục ${seq}` });

  const res = await request(app)
    .post('/api/products')
    .set(headers)
    .send({
      name: `Sản phẩm thử ${seq}`,
      retailPrice: 20000,
      categoryId: category.body.data._id,
      ...overrides,
    });
  if (res.status !== 201) throw new Error(`Không tạo được sản phẩm: ${JSON.stringify(res.body)}`);
  return res.body.data;
};

// Kiểm kho nhập một lô hàng qua API.
export const importBatch = (inventoryUser, productId, overrides = {}) => {
  seq += 1;
  return request(app)
    .post('/api/inventory/import')
    .set(authHeader(inventoryUser))
    .send({
      productId,
      batchCode: `LO_${seq}`,
      quantity: 10,
      costPrice: 5000,
      expirationDate: daysFromNow(30),
      ...overrides,
    });
};

export const totalStock = async (user, productId) => {
  const res = await request(app).get(`/api/inventory?productId=${productId}`).set(authHeader(user));
  return res.body.data?.totalStock;
};
