import request from 'supertest';
import app from '../src/app.js';
import Counter from '../src/shared/models/counter.model.js';
import Order from '../src/modules/order/order.model.js';
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js';
import { createUser, authHeader } from './helpers/factory.js';
import { createProductViaApi, importBatch, totalStock } from './helpers/catalog.js';

beforeAll(connectTestDb);
afterEach(async () => {
  vi.restoreAllMocks();
  await clearTestDb();
});
afterAll(closeTestDb);

let admin;
let cashier;
let product;

beforeEach(async () => {
  admin = await createUser('Admin');
  cashier = await createUser('Cashier');
  const inventory = await createUser('Inventory');
  product = await createProductViaApi(admin, { retailPrice: 10000 });
  await importBatch(inventory, product._id, { quantity: 10 });
});

const sell = (body) => request(app).post('/api/orders').set(authHeader(cashier)).send(body);
const line = (quantity = 1) => ({ productId: product._id, quantity });

describe('Tạo hóa đơn: dữ liệu đầu vào', () => {
  test.each([
    [{ paymentMethod: 'COD' }, 'Phương thức thanh toán không hợp lệ'],
    [{ items: [] }, 'Danh sách sản phẩm là bắt buộc'],
    [{ items: 'abc' }, 'Danh sách sản phẩm là bắt buộc'],
    [{ items: [{ productId: 'abc', quantity: 1 }] }, 'Mỗi sản phẩm phải có mã hợp lệ và số lượng là số nguyên lớn hơn 0'],
    [{ items: [null] }, 'Mỗi sản phẩm phải có mã hợp lệ và số lượng là số nguyên lớn hơn 0'],
    [{ amountReceived: 'nhiều' }, 'Số tiền khách đưa không hợp lệ'],
    [{ amountReceived: -1 }, 'Số tiền khách đưa không hợp lệ'],
  ])('%j bị từ chối', async (override, message) => {
    const res = await sell({ paymentMethod: 'CASH', items: [{ productId: product._id, quantity: 1 }], ...override });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe(message);
  });

  test('số lượng dạng chuỗi bị từ chối (quầy luôn gửi số nguyên)', async () => {
    const res = await sell({ paymentMethod: 'CASH', items: [{ productId: product._id, quantity: '2' }] });
    expect(res.status).toBe(400);
  });

  test('cùng sản phẩm xuất hiện nhiều dòng thì gộp lại', async () => {
    const res = await sell({ paymentMethod: 'CASH', items: [line(2), line(3)] });
    expect(res.status).toBe(201);
    expect(res.body.data.details).toHaveLength(1);
    expect(res.body.data.details[0].quantity).toBe(5);
    expect(res.body.data.order.totalAmount).toBe(50000);
  });

  test('tiền khách đưa dạng chuỗi số vẫn tính tiền thối', async () => {
    const res = await sell({ paymentMethod: 'CASH', items: [line(1)], amountReceived: '50000' });
    expect(res.status).toBe(201);
    expect(res.body.data.order).toMatchObject({ amountReceived: 50000, changeAmount: 40000 });
  });

  test('ngày lọc sai định dạng trả 400', async () => {
    const res = await request(app).get('/api/orders?date=20-12-2026').set(authHeader(cashier));
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Định dạng ngày không hợp lệ. Vui lòng dùng định dạng YYYY-MM-DD');
  });
});

describe('Tạo hóa đơn: lỗi máy chủ', () => {
  test('lỗi bất ngờ trả 500 (trước đây trả 400 kèm thông báo nội bộ) và không trừ kho', async () => {
    vi.spyOn(Counter, 'findOneAndUpdate').mockImplementation(() => {
      throw new Error('mất kết nối cơ sở dữ liệu');
    });

    const res = await sell({ paymentMethod: 'CASH', items: [line(2)] });

    expect(res.status).toBe(500);
    expect(res.body.message).toBe('Lỗi máy chủ, vui lòng thử lại sau');
    vi.restoreAllMocks();
    expect(await totalStock(admin, product._id)).toBe(10);
    expect(await Order.countDocuments()).toBe(0);
  });
});

describe('Xem và hủy hóa đơn: dữ liệu đầu vào', () => {
  test('ID hóa đơn sai định dạng trả 400, không tồn tại trả 404', async () => {
    const bad = await request(app).get('/api/orders/abc').set(authHeader(admin));
    expect(bad.status).toBe(400);
    expect(bad.body.message).toBe('ID hóa đơn không hợp lệ');
    expect((await request(app).get('/api/orders/64b7f0c2a1b2c3d4e5f60718').set(authHeader(admin))).status).toBe(404);
  });

  test('hủy không có lý do trả 400, tồn kho không đổi', async () => {
    const orderId = (await sell({ paymentMethod: 'CASH', items: [line(4)] })).body.data.order._id;

    const res = await request(app).post(`/api/orders/${orderId}/cancel`).set(authHeader(admin)).send({ cancelReason: '   ' });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Vui lòng nhập lý do hủy hóa đơn');
    expect(await totalStock(admin, product._id)).toBe(6);
  });
});

describe('Phiên thanh toán sandbox: dữ liệu đầu vào', () => {
  const createSession = (body) => request(app).post('/api/payments/momo-sandbox').set(authHeader(cashier)).send(body);

  test('không gửi phương thức thì mặc định MOMO', async () => {
    const res = await createSession({ items: [line(2)] });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ method: 'MOMO', amount: 20000 });
    expect(res.body.data.ref).toMatch(/^MOMO[0-9A-F]{8}$/);
  });

  test('phương thức lạ hoặc giỏ hàng rỗng bị từ chối', async () => {
    expect((await createSession({ method: 'CASH', items: [line()] })).body.message).toBe(
      'Phương thức thanh toán sandbox không hợp lệ'
    );
    expect((await createSession({ items: [] })).body.message).toBe('Danh sách sản phẩm là bắt buộc');
  });

  test('mã giao dịch sai định dạng trả 400 ở cả phía quầy và trang sandbox', async () => {
    expect((await request(app).get('/api/payments/momo-sandbox/abc').set(authHeader(cashier))).status).toBe(400);
    const res = await request(app).post('/api/payments/sandbox/MOMO123/pay').send({ otp: '123456' });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Mã giao dịch không hợp lệ');
  });
});
