import request from 'supertest';
import app from '../src/app.js';
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js';
import { createUser, authHeader } from './helpers/factory.js';
import { createProductViaApi, daysFromNow } from './helpers/catalog.js';

beforeAll(connectTestDb);
afterEach(clearTestDb);
afterAll(closeTestDb);

let admin;
let cashier;
let inventory;
let product;

beforeEach(async () => {
  admin = await createUser('Admin');
  cashier = await createUser('Cashier');
  inventory = await createUser('Inventory');
  product = await createProductViaApi(admin, { retailPrice: 15000, minStock: 10 });
});

const createRequest = (user, body = {}) =>
  request(app).post('/api/restock-requests').set(authHeader(user)).send({ productId: product._id, ...body });

const fulfillPayload = () => ({
  batchCode: 'DX_1',
  quantity: 25,
  costPrice: 9000,
  expirationDate: daysFromNow(60),
});

const fulfill = (user, id, body = fulfillPayload()) =>
  request(app).post(`/api/restock-requests/${id}/fulfill`).set(authHeader(user)).send(body);

describe('Đề xuất nhập hàng: Thu ngân → Kiểm kho → Admin', () => {
  test('chỉ Thu ngân được gửi đề xuất', async () => {
    expect((await createRequest(admin)).status).toBe(403);
    expect((await createRequest(inventory)).status).toBe(403);

    const res = await createRequest(cashier, { requestedQuantity: 25, note: 'Hết hàng tại quầy' });
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('PENDING');
  });

  test('chặn gửi trùng khi đang có đề xuất PENDING (409)', async () => {
    await createRequest(cashier);

    expect((await createRequest(cashier)).status).toBe(409);
  });

  test('chỉ Kiểm kho được xử lý đề xuất', async () => {
    const id = (await createRequest(cashier)).body.data._id;

    expect((await fulfill(admin, id)).status).toBe(403);
    expect((await fulfill(cashier, id)).status).toBe(403);
  });

  test('Kiểm kho nhập hàng cho đề xuất: đề xuất FULFILLED, quầy thấy tồn mới', async () => {
    const id = (await createRequest(cashier, { requestedQuantity: 25 })).body.data._id;

    const res = await fulfill(inventory, id);
    expect(res.status).toBe(200);
    expect(res.body.data.request.status).toBe('FULFILLED');
    expect(res.body.data.request.fulfilledBatchCode).toBe('DX_1');

    const pos = await request(app)
      .get(`/api/products?includeStock=true&barcode=${encodeURIComponent(product.barcode)}`)
      .set(authHeader(cashier));
    expect(pos.body.data[0].stock).toBe(25);
  });

  test('Kiểm kho từ chối đề xuất; Admin xem được KPI, Thu ngân thì không', async () => {
    const id1 = (await createRequest(cashier)).body.data._id;
    await fulfill(inventory, id1);
    const id2 = (await createRequest(cashier, { requestedQuantity: 10 })).body.data._id;

    const reject = await request(app)
      .post(`/api/restock-requests/${id2}/reject`)
      .set(authHeader(inventory))
      .send({ resolutionNote: 'Nhà cung cấp tạm hết hàng' });
    expect(reject.status).toBe(200);
    expect(reject.body.data.status).toBe('REJECTED');

    const summary = await request(app).get('/api/restock-requests/summary').set(authHeader(admin));
    expect(summary.status).toBe(200);
    expect(summary.body.data.fulfilledCount).toBe(1);
    expect(summary.body.data.rejectedCount).toBe(1);

    expect((await request(app).get('/api/restock-requests/summary').set(authHeader(cashier))).status).toBe(403);
  });
});
