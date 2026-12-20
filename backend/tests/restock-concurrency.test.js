import request from 'supertest';
import app from '../src/app.js';
import Inventory from '../src/modules/inventory/inventory.model.js';
import InventoryLog from '../src/modules/inventory/inventoryLog.model.js';
import RestockRequest from '../src/modules/restock/restockRequest.model.js';
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js';
import { createUser, authHeader } from './helpers/factory.js';
import { createProductViaApi, daysFromNow } from './helpers/catalog.js';

beforeAll(connectTestDb);
afterEach(clearTestDb);
afterAll(closeTestDb);

// #7: xử lý / từ chối đề xuất phải là thao tác atomic; không có 2 đề xuất PENDING cho cùng sản phẩm.
let cashier;
let inventory;
let product;

beforeEach(async () => {
  const admin = await createUser('Admin');
  cashier = await createUser('Cashier');
  inventory = await createUser('Inventory');
  product = await createProductViaApi(admin);
});

const createRequest = () =>
  request(app).post('/api/restock-requests').set(authHeader(cashier)).send({ productId: product._id });

const fulfill = (id, batchCode) =>
  request(app)
    .post(`/api/restock-requests/${id}/fulfill`)
    .set(authHeader(inventory))
    .send({ batchCode, quantity: 10, costPrice: 5000, expirationDate: daysFromNow(30) });

const reject = (id) =>
  request(app)
    .post(`/api/restock-requests/${id}/reject`)
    .set(authHeader(inventory))
    .send({ resolutionNote: 'Nhà cung cấp hết hàng' });

test('2 lần xử lý đồng thời: chỉ 1 thành công, chỉ 1 lô và 1 dòng thẻ kho được tạo', async () => {
  const id = (await createRequest()).body.data._id;

  const results = await Promise.all([fulfill(id, 'LO_A'), fulfill(id, 'LO_B')]);

  expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
  expect(await Inventory.countDocuments({ productId: product._id })).toBe(1);
  expect(await InventoryLog.countDocuments({ productId: product._id })).toBe(1);
});

test('xử lý và từ chối đồng thời: chỉ 1 thao tác thành công', async () => {
  const id = (await createRequest()).body.data._id;

  const results = await Promise.all([fulfill(id, 'LO_A'), reject(id)]);

  expect(results.filter((r) => r.status === 200)).toHaveLength(1);
  const doc = await RestockRequest.findById(id);
  const batches = await Inventory.countDocuments({ productId: product._id });
  expect(batches).toBe(doc.status === 'FULFILLED' ? 1 : 0);
});

test('từ chối 2 lần đồng thời: chỉ 1 thành công', async () => {
  const id = (await createRequest()).body.data._id;

  const results = await Promise.all([reject(id), reject(id)]);

  expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
});

test('2 đề xuất gửi đồng thời cho cùng sản phẩm: chỉ 1 được tạo, yêu cầu còn lại nhận 409', async () => {
  const results = await Promise.all([createRequest(), createRequest(), createRequest()]);

  expect(results.filter((r) => r.status === 201)).toHaveLength(1);
  expect(results.filter((r) => r.status === 409)).toHaveLength(2);
  expect(await RestockRequest.countDocuments({ productId: product._id, status: 'PENDING' })).toBe(1);
});

test('xử lý đề xuất không tồn tại trả 404', async () => {
  const res = await fulfill('64b7f0c2a1b2c3d4e5f60718', 'LO_X');
  expect(res.status).toBe(404);
});

test('sau khi đề xuất đã xử lý, Thu ngân gửi được đề xuất mới cho sản phẩm đó', async () => {
  const id = (await createRequest()).body.data._id;
  await fulfill(id, 'LO_A');

  expect((await createRequest()).status).toBe(201);
});
