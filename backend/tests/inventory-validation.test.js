import request from 'supertest';
import app from '../src/app.js';
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js';
import { createUser, authHeader } from './helpers/factory.js';
import { createProductViaApi, importBatch } from './helpers/catalog.js';

beforeAll(connectTestDb);
afterEach(clearTestDb);
afterAll(closeTestDb);

let inv;
let cashier;
let product;

beforeEach(async () => {
  const admin = await createUser('Admin');
  cashier = await createUser('Cashier');
  inv = await createUser('Inventory');
  product = await createProductViaApi(admin, { minStock: 8 });
});

const post = (user, url, body) => request(app).post(url).set(authHeader(user)).send(body);

describe('Nhập kho: dữ liệu đầu vào', () => {
  test.each([
    [{ productId: undefined, batchCode: 'L1', quantity: 1, costPrice: 1 }, 'Mã sản phẩm, mã lô hàng, số lượng và giá nhập là bắt buộc'],
    [{ quantity: 1, costPrice: 1 }, 'Mã sản phẩm, mã lô hàng, số lượng và giá nhập là bắt buộc'],
    [{ batchCode: 'L1', costPrice: 1 }, 'Mã sản phẩm, mã lô hàng, số lượng và giá nhập là bắt buộc'],
    [{ productId: 'X', batchCode: 'L1', quantity: 1, costPrice: 1 }, 'ID sản phẩm không hợp lệ'],
    [{ batchCode: 'L1', quantity: 1.5, costPrice: 1 }, 'Số lượng nhập kho phải là số nguyên lớn hơn 0'],
    [{ batchCode: 'L1', quantity: 1, costPrice: -1 }, 'Giá nhập phải là số không âm'],
    [{ batchCode: 'L1', quantity: 1, costPrice: 1, expirationDate: 'abc' }, 'Ngày hết hạn không hợp lệ'],
  ])('%j bị từ chối', async (body, message) => {
    const res = await post(inv, '/api/inventory/import', { productId: product._id, ...body });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe(message);
  });

  test('số lượng dạng chuỗi số vẫn nhập được; không có hạn dùng thì lưu null', async () => {
    const res = await post(inv, '/api/inventory/import', {
      productId: product._id,
      batchCode: 'L1',
      quantity: '7',
      costPrice: '1000',
      expirationDate: '',
    });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ quantity: 7, costPrice: 1000, expirationDate: null });
  });

  test('sản phẩm không tồn tại trả 404', async () => {
    const res = await post(inv, '/api/inventory/import', {
      productId: '64b7f0c2a1b2c3d4e5f60718',
      batchCode: 'L1',
      quantity: 1,
      costPrice: 1,
    });
    expect(res.status).toBe(404);
  });
});

describe('Kiểm kê, xuất hủy, định mức', () => {
  test('ID lô sai định dạng trả 400, lô không tồn tại trả 404', async () => {
    expect((await post(inv, '/api/inventory/batches/abc/adjust', { actualQuantity: 1, reason: 'abc' })).status).toBe(400);
    const missing = await post(inv, '/api/inventory/batches/64b7f0c2a1b2c3d4e5f60718/dispose', { reason: 'Hết hạn' });
    expect(missing.status).toBe(404);
  });

  test('kiểm kê không thay đổi số lượng thì báo 400', async () => {
    const batchId = (await importBatch(inv, product._id, { quantity: 5 })).body.data._id;
    const res = await post(inv, `/api/inventory/batches/${batchId}/adjust`, { actualQuantity: 5, reason: 'Kiểm kê' });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Số lượng kiểm kê thực tế không thay đổi so với tồn kho hiện tại');
  });

  test('xuất hủy không gửi số lượng thì hủy toàn bộ lô', async () => {
    const batchId = (await importBatch(inv, product._id, { quantity: 5 })).body.data._id;
    const res = await post(inv, `/api/inventory/batches/${batchId}/dispose`, { reason: 'Hàng hỏng' });
    expect(res.status).toBe(200);
    expect(res.body.data.batch.quantity).toBe(0);
    expect((await post(inv, `/api/inventory/batches/${batchId}/dispose`, { reason: 'Hàng hỏng' })).status).toBe(400);
  });

  test('định mức tồn âm bị từ chối', async () => {
    const res = await request(app)
      .patch(`/api/inventory/products/${product._id}/min-stock`)
      .set(authHeader(inv))
      .send({ minStock: -2 });
    expect(res.status).toBe(400);
  });
});

describe('Đề xuất nhập hàng: dữ liệu đầu vào', () => {
  test('không gửi số lượng thì đề xuất gấp đôi định mức (tối thiểu 10) và ghi tồn lúc đề xuất', async () => {
    await importBatch(inv, product._id, { quantity: 3 });
    // Nhập kho tự đóng đề xuất đang chờ (lỗi 5, chờ xác nhận) nên tạo đề xuất sau khi nhập.
    const res = await post(cashier, '/api/restock-requests', { productId: product._id });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ requestedQuantity: 16, stockAtRequest: 3, note: 'Quầy báo sắp hết / hết hàng' });
  });

  test('số lượng đề xuất không hợp lệ bị từ chối', async () => {
    const res = await post(cashier, '/api/restock-requests', { productId: product._id, requestedQuantity: 0 });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Số lượng đề xuất nhập phải là số nguyên lớn hơn 0');
  });

  test('từ chối cần lý do ít nhất 3 ký tự; xử lý thiếu mã lô bị từ chối', async () => {
    const id = (await post(cashier, '/api/restock-requests', { productId: product._id })).body.data._id;

    expect((await post(inv, `/api/restock-requests/${id}/reject`, { resolutionNote: 'ab' })).status).toBe(400);
    const fulfill = await post(inv, `/api/restock-requests/${id}/fulfill`, { quantity: 5, costPrice: 1 });
    expect(fulfill.status).toBe(400);
    expect(fulfill.body.message).toBe('Mã lô hàng, số lượng nhập và giá vốn là bắt buộc');
  });
});
