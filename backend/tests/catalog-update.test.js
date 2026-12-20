import request from 'supertest';
import app from '../src/app.js';
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js';
import { createUser, authHeader } from './helpers/factory.js';

beforeAll(connectTestDb);
afterEach(clearTestDb);
afterAll(closeTestDb);

let headers;
let categoryId;

beforeEach(async () => {
  headers = authHeader(await createUser('Admin'));
  categoryId = (await request(app).post('/api/categories').set(headers).send({ name: 'Đồ uống' })).body.data._id;
});

const create = (body) => request(app).post('/api/products').set(headers).send({ categoryId, retailPrice: 10000, ...body });
const update = (id, body) => request(app).put(`/api/products/${id}`).set(headers).send(body);
const search = (q) => request(app).get(`/api/products?search=${encodeURIComponent(q)}`).set(headers);

describe('Tạo sản phẩm: dữ liệu đầu vào', () => {
  test('giá bán dạng chuỗi số vẫn được chấp nhận', async () => {
    const res = await create({ name: 'Trà xanh', retailPrice: '12000' });
    expect(res.status).toBe(201);
    expect(res.body.data.retailPrice).toBe(12000);
  });

  test('giá âm, minStock không nguyên, danh mục không tồn tại bị chặn', async () => {
    expect((await create({ name: 'Trà A', retailPrice: -1 })).status).toBe(400);
    expect((await create({ name: 'Trà B', minStock: 1.5 })).status).toBe(400);
    expect((await create({ name: 'Trà C', categoryId: '64b7f0c2a1b2c3d4e5f60718' })).status).toBe(404);
  });

  test('thiếu giá bán trả 400 với thông báo bắt buộc', async () => {
    const res = await request(app).post('/api/products').set(headers).send({ name: 'Trà D', categoryId });
    expect(res.status).toBe(400);
    expect(res.body.message).toContain('bắt buộc');
  });
});

describe('Cập nhật sản phẩm (PUT /api/products/:id)', () => {
  test('đổi tên thì tìm không dấu theo tên mới', async () => {
    const id = (await create({ name: 'Nước cam' })).body.data._id;

    const res = await update(id, { name: 'Nước chanh muối' });

    expect(res.status).toBe(200);
    expect((await search('chanh muoi')).body.data.map((p) => p._id)).toEqual([id]);
    expect((await search('nuoc cam')).body.data).toHaveLength(0);
  });

  test('đổi sang tên hoặc mã vạch đã có thì trả 409', async () => {
    await create({ name: 'Nước cam', barcode: 'B1' });
    const id = (await create({ name: 'Nước táo', barcode: 'B2' })).body.data._id;

    expect((await update(id, { name: 'NƯỚC CAM' })).status).toBe(409);
    expect((await update(id, { barcode: 'B1' })).status).toBe(409);
  });

  test('giữ nguyên tên của chính nó thì không bị coi là trùng', async () => {
    const id = (await create({ name: 'Nước cam' })).body.data._id;
    expect((await update(id, { name: 'Nước cam', retailPrice: 15000 })).status).toBe(200);
  });

  test('mã vạch rỗng, tên quá ngắn, giá âm trả 400', async () => {
    const id = (await create({ name: 'Nước cam' })).body.data._id;

    expect((await update(id, { barcode: '  ' })).status).toBe(400);
    expect((await update(id, { name: 'A' })).status).toBe(400);
    expect((await update(id, { retailPrice: -5 })).status).toBe(400);
  });

  test('ẩn sản phẩm thì không còn trong danh sách mặc định, vẫn thấy khi includeInactive=true', async () => {
    const id = (await create({ name: 'Nước cam' })).body.data._id;

    expect((await update(id, { isActive: false })).status).toBe(200);
    expect((await request(app).get('/api/products').set(headers)).body.data).toHaveLength(0);
    expect((await request(app).get('/api/products?includeInactive=true').set(headers)).body.data).toHaveLength(1);
  });

  test('ID sai định dạng trả 400, sản phẩm không tồn tại trả 404', async () => {
    expect((await update('abc', { retailPrice: 1 })).status).toBe(400);
    expect((await update('64b7f0c2a1b2c3d4e5f60718', { retailPrice: 1 })).status).toBe(404);
  });

  test('đổi sang danh mục không tồn tại trả 404', async () => {
    const id = (await create({ name: 'Nước cam' })).body.data._id;
    expect((await update(id, { categoryId: '64b7f0c2a1b2c3d4e5f60718' })).status).toBe(404);
  });
});
