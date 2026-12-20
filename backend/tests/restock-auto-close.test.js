import request from 'supertest';
import app from '../src/app.js';
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js';
import { createUser, authHeader } from './helpers/factory.js';
import { createProductViaApi, importBatch } from './helpers/catalog.js';
import Inventory from '../src/modules/inventory/inventory.model.js';
import InventoryLog from '../src/modules/inventory/inventoryLog.model.js';
import RestockRequest from '../src/modules/restock/restockRequest.model.js';

// Lỗi 5 (#22), phương án (a): nhập lô thường chỉ tự đóng đề xuất đang chờ
// khi số lượng nhập >= số lượng đề xuất.

beforeAll(connectTestDb);
afterEach(clearTestDb);
afterAll(closeTestDb);

let cashier;
let inventory;
let product;

beforeEach(async () => {
  const admin = await createUser('Admin');
  cashier = await createUser('Cashier');
  inventory = await createUser('Inventory');
  product = await createProductViaApi(admin, { minStock: 10 });
});

const requestRestock = async (requestedQuantity) => {
  const res = await request(app)
    .post('/api/restock-requests')
    .set(authHeader(cashier))
    .send({ productId: product._id, requestedQuantity });
  expect(res.status).toBe(201);
  return res.body.data._id;
};

test('nhập ít hơn số đề xuất: đề xuất vẫn PENDING', async () => {
  const id = await requestRestock(50);

  expect((await importBatch(inventory, product._id, { batchCode: 'L1', quantity: 1 })).status).toBe(201);

  const req = await RestockRequest.findById(id);
  expect(req.status).toBe('PENDING');
  expect(req.fulfilledBatchId ?? null).toBeNull();
});

test('nhập đủ số đề xuất: đề xuất FULFILLED, gắn đúng lô vừa nhập', async () => {
  const id = await requestRestock(50);

  const res = await importBatch(inventory, product._id, { batchCode: 'L2', quantity: 50 });
  expect(res.status).toBe(201);

  const req = await RestockRequest.findById(id);
  expect(req.status).toBe('FULFILLED');
  expect(String(req.fulfilledBatchId)).toBe(String(res.body.data._id));
  expect(req.fulfilledBatchCode).toBe('L2');
  expect(String(req.fulfilledBy)).toBe(String(inventory._id));
});

test('nhập nhiều hơn số đề xuất cũng đóng đề xuất', async () => {
  const id = await requestRestock(20);

  await importBatch(inventory, product._id, { batchCode: 'L3', quantity: 30 });

  expect((await RestockRequest.findById(id)).status).toBe('FULFILLED');
});

test('nhập thiếu trước, lần sau nhập đủ thì đề xuất mới đóng', async () => {
  const id = await requestRestock(40);

  await importBatch(inventory, product._id, { batchCode: 'L4', quantity: 10 });
  expect((await RestockRequest.findById(id)).status).toBe('PENDING');

  await importBatch(inventory, product._id, { batchCode: 'L5', quantity: 40 });
  expect((await RestockRequest.findById(id)).status).toBe('FULFILLED');
});

test('nhập lỗi (trùng mã lô) thì không tạo lô, không ghi thẻ kho, không đóng đề xuất', async () => {
  const id = await requestRestock(10);
  await importBatch(inventory, product._id, { batchCode: 'L6', quantity: 5 });

  const dup = await importBatch(inventory, product._id, { batchCode: 'L6', quantity: 99 });
  expect(dup.status).toBe(409);

  expect(await Inventory.countDocuments({ productId: product._id })).toBe(1);
  expect(await InventoryLog.countDocuments({ productId: product._id })).toBe(1);
  expect((await RestockRequest.findById(id)).status).toBe('PENDING');
});
