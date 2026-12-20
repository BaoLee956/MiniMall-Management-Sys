import request from 'supertest';
import app from '../src/app.js';
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js';
import { createUser, authHeader } from './helpers/factory.js';
import { createProductViaApi, importBatch, totalStock, daysFromNow } from './helpers/catalog.js';

beforeAll(connectTestDb);
afterEach(clearTestDb);
afterAll(closeTestDb);

let admin;
let cashier;
let inventory;
let product;

beforeEach(async () => {
  admin = await createUser('Admin', { username: 'admin' });
  cashier = await createUser('Cashier', { username: 'cashier' });
  inventory = await createUser('Inventory', { username: 'inventory' });
  product = await createProductViaApi(admin, { retailPrice: 20000 });
});

const sell = (user, body) => request(app).post('/api/orders').set(authHeader(user)).send(body);
const cancel = (orderId, reason = 'Khách đổi ý') =>
  request(app).post(`/api/orders/${orderId}/cancel`).set(authHeader(admin)).send({ cancelReason: reason });

describe('Nhập kho', () => {
  test('chặn nhập lô đã hết hạn (400)', async () => {
    const res = await importBatch(inventory, product._id, { expirationDate: daysFromNow(-1) });
    expect(res.status).toBe(400);
  });

  test('nhập lô hợp lệ thì tồn kho tăng', async () => {
    const res = await importBatch(inventory, product._id, { quantity: 10 });
    expect(res.status).toBe(201);
    expect(await totalStock(admin, product._id)).toBe(10);
  });
});

describe('Bán hàng', () => {
  beforeEach(async () => {
    await importBatch(inventory, product._id, { quantity: 10, costPrice: 5000 });
  });

  test('tạo đơn BANKING lưu paymentRef và trừ kho', async () => {
    const res = await sell(cashier, {
      paymentMethod: 'BANKING',
      paymentRef: 'MINIPOS123',
      idempotencyKey: 'k1',
      items: [{ productId: product._id, quantity: 3 }],
    });

    expect(res.status).toBe(201);
    expect(res.body.data.order.paymentRef).toBe('MINIPOS123');
    expect(res.body.data.order.totalAmount).toBe(60000);
    expect(await totalStock(admin, product._id)).toBe(7);
  });

  test('server tự tính giá, bỏ qua giá client gửi lên', async () => {
    const res = await sell(cashier, {
      paymentMethod: 'CASH',
      items: [{ productId: product._id, quantity: 1, price: 1 }],
    });

    expect(res.status).toBe(201);
    expect(res.body.data.order.totalAmount).toBe(20000);
  });

  test('chặn phương thức thanh toán không còn hỗ trợ (CARD)', async () => {
    const res = await sell(cashier, { paymentMethod: 'CARD', items: [{ productId: product._id, quantity: 1 }] });
    expect(res.status).toBe(400);
  });

  test('tiền mặt: chặn khách đưa thiếu tiền, tính đúng tiền thối', async () => {
    const low = await sell(cashier, {
      paymentMethod: 'CASH',
      amountReceived: 1,
      items: [{ productId: product._id, quantity: 1 }],
    });
    expect(low.status).toBe(400);

    const ok = await sell(cashier, {
      paymentMethod: 'CASH',
      amountReceived: 100000,
      items: [{ productId: product._id, quantity: 1 }],
    });
    expect(ok.status).toBe(201);
    expect(ok.body.data.order.amountReceived).toBe(100000);
    expect(ok.body.data.order.changeAmount).toBe(80000);
  });

  test('đặt vượt tồn kho thì rollback toàn bộ (400), tồn không đổi', async () => {
    const res = await sell(cashier, { paymentMethod: 'CASH', items: [{ productId: product._id, quantity: 11 }] });

    expect(res.status).toBe(400);
    expect(await totalStock(admin, product._id)).toBe(10);
  });

  test('xuất kho theo FEFO: lô hết hạn sớm hơn được trừ trước, lưu giá vốn từng lô', async () => {
    const product2 = await createProductViaApi(admin);
    await importBatch(inventory, product2._id, { batchCode: 'LATE', quantity: 5, costPrice: 7000, expirationDate: daysFromNow(60) });
    await importBatch(inventory, product2._id, { batchCode: 'EARLY', quantity: 2, costPrice: 4000, expirationDate: daysFromNow(10) });

    const res = await sell(cashier, { paymentMethod: 'CASH', items: [{ productId: product2._id, quantity: 3 }] });

    expect(res.status).toBe(201);
    const allocations = res.body.data.details[0].allocations;
    expect(allocations.map((a) => [a.quantity, a.costPrice])).toEqual([
      [2, 4000],
      [1, 7000],
    ]);
  });
});

describe('Chống bấm đúp (idempotency)', () => {
  beforeEach(async () => {
    await importBatch(inventory, product._id, { quantity: 10 });
  });

  test('gửi lại cùng idempotencyKey trả đơn cũ (200), không trừ kho lần 2', async () => {
    const body = {
      paymentMethod: 'BANKING',
      paymentRef: 'MINIPOS1',
      idempotencyKey: 'same-key',
      items: [{ productId: product._id, quantity: 3 }],
    };
    const first = await sell(cashier, body);
    const second = await sell(cashier, body);

    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(second.body.data.order._id).toBe(first.body.data.order._id);
    expect(await totalStock(admin, product._id)).toBe(7);
  });

  test('2 yêu cầu đồng thời cùng key chỉ tạo 1 đơn, kho trừ đúng 1 lần', async () => {
    const body = {
      paymentMethod: 'BANKING',
      paymentRef: 'MINIPOS2',
      idempotencyKey: 'double-click',
      items: [{ productId: product._id, quantity: 1 }],
    };
    const results = await Promise.all([sell(cashier, body), sell(cashier, body)]);

    const orderIds = new Set(results.filter((r) => r.body.success).map((r) => r.body.data.order._id));
    expect(orderIds.size).toBe(1);
    expect(await totalStock(admin, product._id)).toBe(9);
  });
});

describe('Hủy đơn', () => {
  test('hủy đơn hoàn kho đúng số lượng và chặn hủy lần 2', async () => {
    await importBatch(inventory, product._id, { quantity: 10 });
    const order = await sell(cashier, { paymentMethod: 'CASH', items: [{ productId: product._id, quantity: 3 }] });
    const orderId = order.body.data.order._id;

    expect((await cancel(orderId)).status).toBe(200);
    expect(await totalStock(admin, product._id)).toBe(10);
    expect((await cancel(orderId, 'Hủy lần 2')).status).toBe(400);
  });

  test('chỉ Admin được hủy đơn', async () => {
    await importBatch(inventory, product._id, { quantity: 10 });
    const order = await sell(cashier, { paymentMethod: 'CASH', items: [{ productId: product._id, quantity: 1 }] });

    const res = await request(app)
      .post(`/api/orders/${order.body.data.order._id}/cancel`)
      .set(authHeader(cashier))
      .send({ cancelReason: 'x' });

    expect(res.status).toBe(403);
  });
});

describe('Báo cáo ngày (GET /api/orders/daily)', () => {
  test('cộng đúng doanh thu, lãi gộp theo giá vốn lô và theo phương thức thanh toán', async () => {
    await importBatch(inventory, product._id, { quantity: 20, costPrice: 5000 });
    for (const [i, method] of ['CASH', 'CASH', 'BANKING'].entries()) {
      const res = await sell(cashier, {
        paymentMethod: method,
        ...(method === 'BANKING' ? { paymentRef: 'MINIPOSREPORT' } : {}),
        idempotencyKey: `report-${i}`,
        items: [{ productId: product._id, quantity: 2 }],
      });
      expect(res.status).toBe(201);
    }

    const res = await request(app).get('/api/orders/daily').set(authHeader(admin));
    const report = res.body.data;
    const byMethod = Object.fromEntries(report.byPaymentMethod.map((m) => [m.method, m]));

    expect(res.status).toBe(200);
    expect(report.totalOrders).toBe(3);
    expect(report.totalRevenue).toBe(120000);
    expect(report.grossProfit).toBe(120000 - 6 * 5000);
    expect(byMethod.CASH).toMatchObject({ orders: 2, amount: 80000 });
    expect(byMethod.BANKING).toMatchObject({ orders: 1, amount: 40000 });
    expect(Array.isArray(report.topProducts)).toBe(true);
    expect(report.cancelled.count).toBe(0);
  });
});

describe('Số hóa đơn và danh sách đơn', () => {
  test('số hóa đơn có dạng HD-YYYYMMDD-NNNN và tăng tuần tự', async () => {
    await importBatch(inventory, product._id, { quantity: 10 });
    const a = await sell(cashier, { paymentMethod: 'CASH', items: [{ productId: product._id, quantity: 1 }] });
    const b = await sell(cashier, { paymentMethod: 'CASH', items: [{ productId: product._id, quantity: 1 }] });

    const noA = a.body.data.order.orderNo;
    const noB = b.body.data.order.orderNo;
    expect(noA).toMatch(/^HD-\d{8}-\d{4}$/);
    expect(Number(noB.slice(-4))).toBe(Number(noA.slice(-4)) + 1);
  });

  test('Thu ngân xem đơn của mình, Admin xem tất cả, Kiểm kho bị chặn', async () => {
    const cashier2 = await createUser('Cashier', { username: 'cashier2' });
    await importBatch(inventory, product._id, { quantity: 10 });
    const own = await sell(cashier, { paymentMethod: 'CASH', items: [{ productId: product._id, quantity: 1 }] });
    await sell(cashier2, { paymentMethod: 'CASH', items: [{ productId: product._id, quantity: 1 }] });
    const vnToday = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const mine = await request(app).get(`/api/orders?mine=true&date=${vnToday}`).set(authHeader(cashier));
    expect(mine.status).toBe(200);
    expect(mine.body.data.map((o) => o._id)).toEqual([own.body.data.order._id]);

    const all = await request(app).get(`/api/orders?date=${vnToday}`).set(authHeader(admin));
    expect(all.status).toBe(200);
    expect(all.body.data).toHaveLength(2);

    const denied = await request(app).get(`/api/orders?date=${vnToday}`).set(authHeader(inventory));
    expect(denied.status).toBe(403);
  });
});

describe('Nghiệp vụ Kiểm kho', () => {
  test('kiểm kê, xuất hủy, định mức tồn tối thiểu và thẻ kho', async () => {
    const batch = await importBatch(inventory, product._id, { quantity: 5, costPrice: 4000 });
    const batchId = batch.body.data._id;
    const invHeader = authHeader(inventory);

    const adjust = await request(app)
      .post(`/api/inventory/batches/${batchId}/adjust`)
      .set(invHeader)
      .send({ actualQuantity: 4, reason: 'Kiểm kê thiếu 1' });
    expect(adjust.status).toBe(200);
    expect(await totalStock(admin, product._id)).toBe(4);

    const dispose = await request(app)
      .post(`/api/inventory/batches/${batchId}/dispose`)
      .set(invHeader)
      .send({ disposeQuantity: 4, reason: 'Hàng hỏng' });
    expect(dispose.status).toBe(200);
    expect(await totalStock(admin, product._id)).toBe(0);

    const minStock = await request(app)
      .patch(`/api/inventory/products/${product._id}/min-stock`)
      .set(invHeader)
      .send({ minStock: 15 });
    expect(minStock.status).toBe(200);

    const low = await request(app).get('/api/inventory/low-stock').set(invHeader);
    expect(low.body.data.some((item) => item._id === product._id)).toBe(true);

    const logs = await request(app).get(`/api/inventory/logs?productId=${product._id}&limit=10`).set(invHeader);
    expect(logs.status).toBe(200);
    expect(logs.body.data.length).toBeGreaterThanOrEqual(3);
  });
});
