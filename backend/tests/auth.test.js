import request from 'supertest';
import app from '../src/app.js';
import User from '../src/modules/user/user.model.js';
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js';
import { createUser, authHeader, DEFAULT_PASSWORD } from './helpers/factory.js';

beforeAll(connectTestDb);
afterEach(clearTestDb);
afterAll(closeTestDb);

const login = (username, password) =>
  request(app).post('/api/auth/login').send({ username, password });

describe('Tạo tài khoản nhân viên (POST /api/auth/register)', () => {
  test('không có token thì bị chặn 401', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ username: 'hacker', password: '12345678', role: 'Admin' });

    expect(res.status).toBe(401);
  });

  test('Admin tạo được Thu ngân và Kiểm kho', async () => {
    const admin = await createUser('Admin');

    for (const role of ['Cashier', 'Inventory']) {
      const res = await request(app)
        .post('/api/auth/register')
        .set(authHeader(admin))
        .send({ username: `new_${role}`, password: '12345678', role });

      expect(res.status).toBe(201);
      expect(await User.exists({ username: `new_${role}`, role })).toBeTruthy();
    }
  });

  test('trùng tên đăng nhập trả 409', async () => {
    const admin = await createUser('Admin');
    await createUser('Cashier', { username: 'cashier' });

    const res = await request(app)
      .post('/api/auth/register')
      .set(authHeader(admin))
      .send({ username: 'cashier', password: '12345678', role: 'Cashier' });

    expect(res.status).toBe(409);
  });

  test('không cho tạo Admin thứ hai (400)', async () => {
    const admin = await createUser('Admin');

    const res = await request(app)
      .post('/api/auth/register')
      .set(authHeader(admin))
      .send({ username: 'admin2', password: '12345678', role: 'Admin' });

    expect(res.status).toBe(400);
  });

  test('Thu ngân không tạo được tài khoản (403)', async () => {
    const cashier = await createUser('Cashier');

    const res = await request(app)
      .post('/api/auth/register')
      .set(authHeader(cashier))
      .send({ username: 'x', password: '12345678', role: 'Cashier' });

    expect(res.status).toBe(403);
  });
});

describe('Quản lý nhân viên (/api/users)', () => {
  test('danh sách nhân viên không lộ mật khẩu', async () => {
    const admin = await createUser('Admin', { username: 'admin' });
    await createUser('Cashier', { username: 'cashier' });

    const res = await request(app).get('/api/users').set(authHeader(admin));

    expect(res.status).toBe(200);
    expect(res.body.data.map((u) => u.username).sort()).toEqual(['admin', 'cashier']);
    expect(res.body.data.every((u) => u.password === undefined)).toBe(true);
  });

  test('Admin không tự khóa được chính mình (400)', async () => {
    const admin = await createUser('Admin');

    const res = await request(app)
      .patch(`/api/users/${admin._id}`)
      .set(authHeader(admin))
      .send({ isActive: false });

    expect(res.status).toBe(400);
  });

  test('không đổi được vai trò nhân viên sau khi tạo (400)', async () => {
    const admin = await createUser('Admin');
    const cashier = await createUser('Cashier');

    const res = await request(app)
      .patch(`/api/users/${cashier._id}`)
      .set(authHeader(admin))
      .send({ role: 'Inventory' });

    expect(res.status).toBe(400);
    expect((await User.findById(cashier._id)).role).toBe('Cashier');
  });

  test('khóa tài khoản thì token cũ bị chặn ngay (401)', async () => {
    const admin = await createUser('Admin');
    const cashier = await createUser('Cashier');
    const cashierHeader = authHeader(cashier);

    const lockRes = await request(app)
      .patch(`/api/users/${cashier._id}`)
      .set(authHeader(admin))
      .send({ isActive: false });
    expect(lockRes.status).toBe(200);

    const res = await request(app).get('/api/products').set(cashierHeader);
    expect(res.status).toBe(401);
  });

  test('tài khoản bị khóa không đăng nhập được', async () => {
    await createUser('Cashier', { username: 'locked', isActive: false });

    const res = await login('locked', DEFAULT_PASSWORD);

    expect(res.status).not.toBe(200);
    expect(res.body.token).toBeUndefined();
  });
});

describe('Mật khẩu', () => {
  test('Admin đặt lại mật khẩu, nhân viên đăng nhập bằng mật khẩu mới', async () => {
    const admin = await createUser('Admin');
    await createUser('Cashier', { username: 'cashier' });
    const cashier = await User.findOne({ username: 'cashier' });

    const resetRes = await request(app)
      .post(`/api/users/${cashier._id}/reset-password`)
      .set(authHeader(admin))
      .send({ newPassword: 'newpassword123' });
    expect(resetRes.status).toBe(200);

    expect((await login('cashier', DEFAULT_PASSWORD)).status).toBe(401);
    expect((await login('cashier', 'newpassword123')).status).toBe(200);
  });

  test('nhân viên tự đổi mật khẩu khi nhập đúng mật khẩu cũ', async () => {
    const cashier = await createUser('Cashier', { username: 'cashier' });

    const res = await request(app)
      .post('/api/auth/change-password')
      .set(authHeader(cashier))
      .send({ oldPassword: DEFAULT_PASSWORD, newPassword: 'cashierpass99' });

    expect(res.status).toBe(200);
    expect((await login('cashier', 'cashierpass99')).status).toBe(200);
  });

  test('mật khẩu cũ sai thì không đổi được', async () => {
    const cashier = await createUser('Cashier', { username: 'cashier' });

    const res = await request(app)
      .post('/api/auth/change-password')
      .set(authHeader(cashier))
      .send({ oldPassword: 'wrong-password', newPassword: 'cashierpass99' });

    expect(res.status).toBeGreaterThanOrEqual(400);
    expect((await login('cashier', DEFAULT_PASSWORD)).status).toBe(200);
  });
});

describe('Phân quyền theo vai trò', () => {
  test('Thu ngân và Kiểm kho không xem được báo cáo của Admin (403)', async () => {
    for (const role of ['Cashier', 'Inventory']) {
      const user = await createUser(role);
      const res = await request(app).get('/api/orders/daily').set(authHeader(user));
      expect(res.status).toBe(403);
    }
  });

  test('Kiểm kho và Admin xem được tồn thấp; Admin xem được thẻ kho', async () => {
    const admin = await createUser('Admin');
    const inventory = await createUser('Inventory');

    expect((await request(app).get('/api/inventory/low-stock').set(authHeader(inventory))).status).toBe(200);
    expect((await request(app).get('/api/inventory/low-stock').set(authHeader(admin))).status).toBe(200);
    expect((await request(app).get('/api/inventory/logs').set(authHeader(admin))).status).toBe(200);
  });

  test('Admin chỉ xem kho, không nhập kho được (403)', async () => {
    const admin = await createUser('Admin');

    const res = await request(app)
      .post('/api/inventory/import')
      .set(authHeader(admin))
      .send({});

    expect(res.status).toBe(403);
  });
});
