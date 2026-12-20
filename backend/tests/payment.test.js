import request from 'supertest';
import app from '../src/app.js';
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js';
import { createUser, authHeader } from './helpers/factory.js';
import { createProductViaApi, importBatch } from './helpers/catalog.js';

beforeAll(connectTestDb);
afterEach(clearTestDb);
afterAll(closeTestDb);

const OTP = '123456';

let cashier;
let headers;
let items;

beforeEach(async () => {
  const admin = await createUser('Admin');
  const inventory = await createUser('Inventory');
  cashier = await createUser('Cashier');
  headers = authHeader(cashier);
  const product = await createProductViaApi(admin, { retailPrice: 20000 });
  await importBatch(inventory, product._id, { quantity: 20, costPrice: 8000 });
  items = [{ productId: product._id, quantity: 2 }];
});

const createSession = (body) => request(app).post('/api/payments/momo-sandbox').set(headers).send(body);
const sessionStatus = async (ref) =>
  (await request(app).get(`/api/payments/momo-sandbox/${ref}`).set(headers)).body.data.status;
const pay = (ref, body = { otp: OTP }) => request(app).post(`/api/payments/sandbox/${ref}/pay`).send(body);
const sell = (body) => request(app).post('/api/orders').set(headers).send(body);

describe('Phiên thanh toán MoMo sandbox', () => {
  test('server tự tính số tiền, phiên ở trạng thái PENDING', async () => {
    const res = await createSession({ items });

    expect(res.status).toBe(201);
    expect(res.body.data.amount).toBe(40000);
    expect(res.body.data.status).toBe('PENDING');
  });

  test('chặn tạo đơn khi khách chưa thanh toán', async () => {
    const { ref } = (await createSession({ items })).body.data;

    const res = await sell({ paymentMethod: 'MOMO', paymentRef: ref, idempotencyKey: 'early', items });

    expect(res.status).toBe(400);
  });

  test('trang sandbox công khai đọc được số tiền', async () => {
    const { ref } = (await createSession({ items })).body.data;

    const res = await request(app).get(`/api/payments/sandbox/${ref}`);

    expect(res.status).toBe(200);
    expect(res.body.data.amount).toBe(40000);
  });

  test('sai OTP hoặc số dư không đủ thì bị từ chối, phiên vẫn PENDING', async () => {
    const { ref } = (await createSession({ items })).body.data;

    expect((await pay(ref, { otp: '000000' })).status).toBe(400);
    expect((await pay(ref, { otp: OTP, simulate: 'INSUFFICIENT_BALANCE' })).status).toBe(400);
    expect(await sessionStatus(ref)).toBe('PENDING');
  });

  test('thanh toán đúng OTP: phiên PAID, tạo được đơn, không dùng lại được', async () => {
    const { ref } = (await createSession({ items })).body.data;

    const paid = await pay(ref);
    expect(paid.status).toBe(200);
    expect(paid.body.data.status).toBe('PAID');
    expect(await sessionStatus(ref)).toBe('PAID');

    const mismatch = await sell({
      paymentMethod: 'MOMO',
      paymentRef: ref,
      idempotencyKey: 'mismatch',
      items: [{ ...items[0], quantity: 3 }],
    });
    expect(mismatch.status).toBe(400);

    const ok = await sell({ paymentMethod: 'MOMO', paymentRef: ref, idempotencyKey: 'ok', items });
    expect(ok.status).toBe(201);
    expect(ok.body.data.order.paymentRef).toBe(ref);

    const reuse = await sell({ paymentMethod: 'MOMO', paymentRef: ref, idempotencyKey: 'reuse', items });
    expect(reuse.status).toBe(400);
  });

  test('khách từ chối thì phiên CANCELLED và không thanh toán lại được', async () => {
    const { ref } = (await createSession({ items })).body.data;

    const decline = await request(app).post(`/api/payments/sandbox/${ref}/decline`).send({});
    expect(decline.status).toBe(200);
    expect(await sessionStatus(ref)).toBe('CANCELLED');

    expect((await pay(ref)).status).toBe(400);
  });
});

describe('Phiên thanh toán Banking sandbox', () => {
  test('tạo phiên BANKING, thanh toán và hoàn tất đơn', async () => {
    const session = await createSession({ method: 'BANKING', items });
    const { ref, lanIp } = session.body.data;

    expect(session.status).toBe(201);
    expect(ref.startsWith('BANK')).toBe(true);
    expect(lanIp).toBeTruthy();

    expect((await pay(ref)).status).toBe(200);

    const order = await sell({ paymentMethod: 'BANKING', paymentRef: ref, idempotencyKey: 'bank', items });
    expect(order.status).toBe(201);
    expect(order.body.data.order.paymentRef).toBe(ref);
  });
});
