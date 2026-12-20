import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import Inventory from '../src/modules/inventory/inventory.model.js';
import InventoryLog from '../src/modules/inventory/inventoryLog.model.js';
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js';
import { createUser, authHeader } from './helpers/factory.js';
import { createProductViaApi, importBatch } from './helpers/catalog.js';

beforeAll(connectTestDb);
afterEach(clearTestDb);
afterAll(closeTestDb);

// #9: kiểm kê / xuất hủy không được ghi đè phần trừ kho của đơn bán chạy đồng thời.
// Cách tái hiện: ngay sau khi handler đọc lô (trước khi ghi), một "đơn bán" khác trừ 1 đơn vị khỏi lô.
// Code đúng phải giữ được phần trừ này; code ghi đè số lượng tuyệt đối sẽ làm mất nó.
let cashier;
let inventory;
let product;
let batchId;

beforeEach(async () => {
  const admin = await createUser('Admin');
  cashier = await createUser('Cashier');
  inventory = await createUser('Inventory');
  product = await createProductViaApi(admin);
  batchId = (await importBatch(inventory, product._id, { quantity: 100 })).body.data._id;
});

afterEach(() => vi.restoreAllMocks());

// Sau lần đọc lô đầu tiên, chèn một lần trừ kho từ bên ngoài (giả lập đơn bán đồng thời).
const interleaveSaleAfterFirstRead = () => {
  const originalExec = mongoose.Query.prototype.exec;
  let fired = false;
  vi.spyOn(mongoose.Query.prototype, 'exec').mockImplementation(async function exec(...args) {
    const result = await originalExec.apply(this, args);
    const filter = this.getFilter?.() ?? {};
    if (!fired && this.model?.modelName === 'Inventory' && String(filter._id) === String(batchId) && this.op === 'findOne') {
      fired = true;
      await Inventory.collection.updateOne({ _id: new mongoose.Types.ObjectId(batchId) }, { $inc: { quantity: -1 } });
    }
    return result;
  });
};

test('xuất hủy không ghi đè phần trừ kho của đơn bán xen giữa', async () => {
  interleaveSaleAfterFirstRead();

  const res = await request(app)
    .post(`/api/inventory/batches/${batchId}/dispose`)
    .set(authHeader(inventory))
    .send({ disposeQuantity: 5, reason: 'Hàng móp méo' });

  expect(res.status).toBe(200);
  // 100 − 1 (đơn bán) − 5 (xuất hủy)
  expect((await Inventory.findById(batchId)).quantity).toBe(94);
  const log = await InventoryLog.findOne({ batchId, action: 'DISPOSE' });
  expect(log).toMatchObject({ previousQty: 99, newQty: 94, quantityChange: -5 });
});

test('kiểm kê ghi thẻ kho khớp với số lượng thực tế trước khi điều chỉnh', async () => {
  interleaveSaleAfterFirstRead();

  const res = await request(app)
    .post(`/api/inventory/batches/${batchId}/adjust`)
    .set(authHeader(inventory))
    .send({ actualQuantity: 90, reason: 'Kiểm kê thiếu hàng' });

  expect(res.status).toBe(200);
  expect((await Inventory.findById(batchId)).quantity).toBe(90);
  // Thẻ kho phải ghi chênh lệch so với tồn thật lúc ghi (99), không phải số đã cũ (100).
  const log = await InventoryLog.findOne({ batchId, action: 'ADJUST' });
  expect(log).toMatchObject({ previousQty: 99, newQty: 90, quantityChange: -9 });
});

test('bán hàng song song với xuất hủy: tồn cuối khớp sổ kho', async () => {
  let sold = 0;
  for (let i = 0; i < 10; i += 1) {
    const [sale, dispose] = await Promise.all([
      request(app)
        .post('/api/orders')
        .set(authHeader(cashier))
        .send({ paymentMethod: 'CASH', items: [{ productId: product._id, quantity: 1 }] }),
      request(app)
        .post(`/api/inventory/batches/${batchId}/dispose`)
        .set(authHeader(inventory))
        .send({ disposeQuantity: 2, reason: 'Hàng móp méo' }),
    ]);
    expect(dispose.status).toBe(200);
    if (sale.status === 201) sold += 1;
  }

  expect((await Inventory.findById(batchId)).quantity).toBe(100 - sold - 20);
});

test('dòng thẻ kho ghi đúng số trước/sau khi xuất hủy', async () => {
  await request(app)
    .post(`/api/inventory/batches/${batchId}/dispose`)
    .set(authHeader(inventory))
    .send({ disposeQuantity: 5, reason: 'Hết hạn' });

  const log = await InventoryLog.findOne({ batchId, action: 'DISPOSE' });
  expect(log).toMatchObject({ previousQty: 100, newQty: 95, quantityChange: -5 });
});

test('xuất hủy quá số lượng còn lại bị chặn (400), tồn không đổi', async () => {
  const res = await request(app)
    .post(`/api/inventory/batches/${batchId}/dispose`)
    .set(authHeader(inventory))
    .send({ disposeQuantity: 101, reason: 'Hết hạn' });

  expect(res.status).toBe(400);
  expect((await Inventory.findById(batchId)).quantity).toBe(100);
});
