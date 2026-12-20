import request from 'supertest';
import app from '../src/app.js';
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js';
import { createUser, authHeader } from './helpers/factory.js';
import { createProductViaApi, importBatch } from './helpers/catalog.js';

beforeAll(connectTestDb);
afterEach(clearTestDb);
afterAll(closeTestDb);

// #6: theo UC05 chỉ Thu ngân bán hàng tại quầy.
let admin;
let cashier;
let inventory;
let items;

beforeEach(async () => {
  admin = await createUser('Admin');
  cashier = await createUser('Cashier');
  inventory = await createUser('Inventory');
  const product = await createProductViaApi(admin);
  await importBatch(inventory, product._id, { quantity: 10 });
  items = [{ productId: product._id, quantity: 1 }];
});

describe('Chỉ Thu ngân được tạo đơn bán (UC05)', () => {
  test.each(['Admin', 'Inventory'])('%s tạo đơn bị chặn 403 và không trừ kho', async (role) => {
    const user = role === 'Admin' ? admin : inventory;

    const res = await request(app)
      .post('/api/orders')
      .set(authHeader(user))
      .send({ paymentMethod: 'CASH', items });

    expect(res.status).toBe(403);
    const stock = await request(app).get(`/api/inventory?productId=${items[0].productId}`).set(authHeader(admin));
    expect(stock.body.data.totalStock).toBe(10);
  });

  test('Thu ngân tạo đơn bình thường', async () => {
    const res = await request(app).post('/api/orders').set(authHeader(cashier)).send({ paymentMethod: 'CASH', items });
    expect(res.status).toBe(201);
  });
});

describe('Chỉ Thu ngân được dùng phiên thanh toán QR', () => {
  test.each(['Admin', 'Inventory'])('%s tạo phiên thanh toán bị chặn 403', async (role) => {
    const user = role === 'Admin' ? admin : inventory;

    const res = await request(app).post('/api/payments/momo-sandbox').set(authHeader(user)).send({ items });

    expect(res.status).toBe(403);
  });

  test('Kiểm kho không xem hay hủy được phiên của Thu ngân', async () => {
    const { ref } = (
      await request(app).post('/api/payments/momo-sandbox').set(authHeader(cashier)).send({ items })
    ).body.data;

    expect((await request(app).get(`/api/payments/momo-sandbox/${ref}`).set(authHeader(inventory))).status).toBe(403);
    expect(
      (await request(app).post(`/api/payments/momo-sandbox/${ref}/cancel`).set(authHeader(inventory))).status
    ).toBe(403);
  });
});

describe('Xem chi tiết hóa đơn', () => {
  test('Kiểm kho không xem được chi tiết hóa đơn (403)', async () => {
    const order = await request(app).post('/api/orders').set(authHeader(cashier)).send({ paymentMethod: 'CASH', items });
    const id = order.body.data.order._id;

    expect((await request(app).get(`/api/orders/${id}`).set(authHeader(inventory))).status).toBe(403);
    expect((await request(app).get(`/api/orders/${id}`).set(authHeader(cashier))).status).toBe(200);
    expect((await request(app).get(`/api/orders/${id}`).set(authHeader(admin))).status).toBe(200);
  });
});
