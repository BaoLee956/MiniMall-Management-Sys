import request from 'supertest';
import app from '../src/app.js';
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js';
import { createUser, authHeader } from './helpers/factory.js';

beforeAll(connectTestDb);
afterEach(clearTestDb);
afterAll(closeTestDb);

let admin;
let headers;

beforeEach(async () => {
  admin = await createUser('Admin');
  headers = authHeader(admin);
});

const createCategory = (name = 'Đồ uống') =>
  request(app).post('/api/categories').set(headers).send({ name, description: 'Danh mục test' });

const createProduct = (body) => request(app).post('/api/products').set(headers).send(body);

const ean13CheckDigit = (base12) => {
  let sum = 0;
  for (let i = 0; i < 12; i += 1) sum += Number(base12[i]) * (i % 2 === 0 ? 1 : 3);
  return (10 - (sum % 10)) % 10;
};

describe('Danh mục', () => {
  test('Admin tạo danh mục và xem lại được', async () => {
    const res = await createCategory('Đồ uống');
    expect(res.status).toBe(201);

    const list = await request(app).get('/api/categories').set(headers);
    expect(list.status).toBe(200);
    expect(list.body.data.some((c) => c._id === res.body.data._id)).toBe(true);
  });

  test('chặn trùng tên danh mục, không phân biệt hoa thường (409)', async () => {
    await createCategory('Đồ Uống');

    const res = await createCategory('đồ uống');

    expect(res.status).toBe(409);
  });

  test('Thu ngân không tạo được danh mục (403)', async () => {
    const cashier = await createUser('Cashier');

    const res = await request(app)
      .post('/api/categories')
      .set(authHeader(cashier))
      .send({ name: 'Bánh kẹo' });

    expect(res.status).toBe(403);
  });
});

describe('Sản phẩm', () => {
  let categoryId;

  beforeEach(async () => {
    categoryId = (await createCategory()).body.data._id;
  });

  test('tạo sản phẩm có mã vạch', async () => {
    const res = await createProduct({
      barcode: 'SP0001',
      name: 'Sữa tươi Vinamilk',
      retailPrice: 10000,
      categoryId,
    });

    expect(res.status).toBe(201);
    expect(res.body.data.barcode).toBe('SP0001');
  });

  test('chặn trùng tên sản phẩm, không phân biệt hoa thường (409)', async () => {
    await createProduct({ barcode: 'SP0001', name: 'Sữa tươi', retailPrice: 10000, categoryId });

    const res = await createProduct({ barcode: 'SP0002', name: 'SỮA TƯƠI', retailPrice: 12000, categoryId });

    expect(res.status).toBe(409);
  });

  test('chặn trùng mã vạch (409)', async () => {
    await createProduct({ barcode: 'SP0001', name: 'Sữa tươi', retailPrice: 10000, categoryId });

    const res = await createProduct({ barcode: 'SP0001', name: 'Nước cam', retailPrice: 12000, categoryId });

    expect(res.status).toBe(409);
  });

  test('chặn tên sản phẩm dưới 2 ký tự (400)', async () => {
    const res = await createProduct({ name: 'A', retailPrice: 5000, categoryId });

    expect(res.status).toBe(400);
  });

  test('không gửi mã vạch thì server tự sinh EAN-13 hợp lệ', async () => {
    const res = await createProduct({ name: 'Bánh mì sandwich', retailPrice: 5000, categoryId });

    expect(res.status).toBe(201);
    const { barcode } = res.body.data;
    expect(barcode).toMatch(/^\d{13}$/);
    expect(ean13CheckDigit(barcode.slice(0, 12))).toBe(Number(barcode[12]));
  });

  test('chỉ trả trường stock khi có includeStock=true', async () => {
    const created = await createProduct({ barcode: 'SP0001', name: 'Sữa tươi', retailPrice: 10000, categoryId });
    const id = created.body.data._id;

    const plain = await request(app).get('/api/products').set(headers);
    expect(plain.body.data.find((p) => p._id === id).stock).toBeUndefined();

    const withStock = await request(app).get('/api/products?includeStock=true').set(headers);
    expect(typeof withStock.body.data.find((p) => p._id === id).stock).toBe('number');
  });

  test('lọc theo mã vạch phải khớp chính xác, không khớp một phần', async () => {
    await createProduct({ barcode: 'SP123456', name: 'Sữa tươi', retailPrice: 10000, categoryId });

    const exact = await request(app).get('/api/products?barcode=SP123456').set(headers);
    expect(exact.status).toBe(200);
    expect(exact.body.data).toHaveLength(1);

    const partial = await request(app).get('/api/products?barcode=SP12').set(headers);
    expect(partial.body.data.every((p) => p.barcode !== 'SP123456')).toBe(true);
  });

  test('tìm kiếm tiếng Việt không dấu theo tên, không tìm theo mã vạch', async () => {
    const created = await createProduct({
      barcode: 'SP999',
      name: 'Dầu gội Clear',
      retailPrice: 50000,
      categoryId,
    });
    const id = created.body.data._id;

    const byName = await request(app).get(`/api/products?search=${encodeURIComponent('dau goi')}`).set(headers);
    expect(byName.status).toBe(200);
    expect(byName.body.data.some((p) => p._id === id)).toBe(true);

    const byBarcode = await request(app).get('/api/products?search=SP999').set(headers);
    expect(byBarcode.body.data.every((p) => p._id !== id)).toBe(true);
  });
});
