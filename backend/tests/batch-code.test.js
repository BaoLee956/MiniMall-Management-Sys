import request from 'supertest';
import app from '../src/app.js';
import Inventory from '../src/modules/inventory/inventory.model.js';
import RestockRequest from '../src/modules/restock/restockRequest.model.js';
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js';
import { createUser, authHeader } from './helpers/factory.js';
import { createProductViaApi, importBatch, daysFromNow } from './helpers/catalog.js';

beforeAll(connectTestDb);
afterEach(clearTestDb);
afterAll(closeTestDb);

// #8: mã lô là duy nhất trong phạm vi một sản phẩm.
let admin;
let cashier;
let inventory;
let product;

beforeEach(async () => {
  admin = await createUser('Admin');
  cashier = await createUser('Cashier');
  inventory = await createUser('Inventory');
  product = await createProductViaApi(admin);
});

test('nhập 2 lô cùng mã cho cùng sản phẩm: lần 2 nhận 409', async () => {
  expect((await importBatch(inventory, product._id, { batchCode: 'LO01' })).status).toBe(201);

  const dup = await importBatch(inventory, product._id, { batchCode: 'LO01' });

  expect(dup.status).toBe(409);
  expect(await Inventory.countDocuments({ productId: product._id })).toBe(1);
});

test('mã lô bị trùng do khoảng trắng thừa vẫn bị chặn', async () => {
  await importBatch(inventory, product._id, { batchCode: 'LO01' });

  expect((await importBatch(inventory, product._id, { batchCode: '  LO01 ' })).status).toBe(409);
});

test('cùng mã lô cho 2 sản phẩm khác nhau vẫn được', async () => {
  const other = await createProductViaApi(admin);

  expect((await importBatch(inventory, product._id, { batchCode: 'LO01' })).status).toBe(201);
  expect((await importBatch(inventory, other._id, { batchCode: 'LO01' })).status).toBe(201);
});

test('xử lý đề xuất với mã lô đã tồn tại: 409 và đề xuất vẫn PENDING', async () => {
  await importBatch(inventory, product._id, { batchCode: 'LO01' });
  // Nhập kho thường tự đóng đề xuất đang chờ (lỗi 5, đang chờ xác nhận), nên tạo đề xuất sau khi nhập.
  const id = (
    await request(app).post('/api/restock-requests').set(authHeader(cashier)).send({ productId: product._id })
  ).body.data._id;

  const res = await request(app)
    .post(`/api/restock-requests/${id}/fulfill`)
    .set(authHeader(inventory))
    .send({ batchCode: 'LO01', quantity: 5, costPrice: 1000, expirationDate: daysFromNow(30) });

  expect(res.status).toBe(409);
  expect((await RestockRequest.findById(id)).status).toBe('PENDING');
  expect(await Inventory.countDocuments({ productId: product._id })).toBe(1);
});
