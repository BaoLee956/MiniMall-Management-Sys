import request from 'supertest';
import app from '../src/app.js';
import User from '../src/modules/user/user.model.js';
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js';
import { createUser, authHeader } from './helpers/factory.js';

beforeAll(connectTestDb);
afterEach(clearTestDb);
afterAll(closeTestDb);

let admin;
beforeEach(async () => {
  admin = await createUser('Admin');
});

const register = (body) => request(app).post('/api/auth/register').set(authHeader(admin)).send(body);

describe('Kiểm tra dữ liệu tạo tài khoản', () => {
  test('không gửi role thì mặc định là Thu ngân, tên đăng nhập được trim', async () => {
    const res = await register({ username: '  thu_ngan  ', password: '12345678' });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ username: 'thu_ngan', role: 'Cashier', isActive: true });
  });

  test.each([
    [{ password: '12345678' }, 'Tên đăng nhập và mật khẩu phải là chuỗi hợp lệ'],
    [{ username: '   ', password: '12345678' }, 'Tên đăng nhập và mật khẩu phải là chuỗi hợp lệ'],
    [{ username: 'a', password: 123 }, 'Tên đăng nhập và mật khẩu phải là chuỗi hợp lệ'],
    [{ username: 'a', password: '12345678', role: 'Admin' }, expect.stringContaining('duy nhất 1 Admin')],
    [{ username: 'a', password: '12345678', role: null }, expect.stringContaining('duy nhất 1 Admin')],
  ])('dữ liệu sai %j trả 400', async (body, message) => {
    const res = await register(body);

    expect(res.status).toBe(400);
    expect(res.body.message).toEqual(message);
  });

  test('không lưu mật khẩu dạng rõ', async () => {
    await register({ username: 'kho1', password: '12345678', role: 'Inventory' });

    const saved = await User.findOne({ username: 'kho1' });
    expect(saved.password).not.toBe('12345678');
  });
});

describe('Kiểm tra dữ liệu đăng nhập và đổi mật khẩu', () => {
  test('thiếu mật khẩu khi đăng nhập trả 400', async () => {
    const res = await request(app).post('/api/auth/login').send({ username: 'admin' });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu hợp lệ');
  });

  test('mật khẩu mới dưới 8 ký tự bị từ chối', async () => {
    const res = await request(app)
      .post('/api/auth/change-password')
      .set(authHeader(admin))
      .send({ oldPassword: '12345678', newPassword: 'short' });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Mật khẩu mới phải có ít nhất 8 ký tự');
  });
});

describe('Kiểm tra dữ liệu quản lý nhân viên', () => {
  test('ID nhân viên sai định dạng trả 400', async () => {
    const res = await request(app).patch('/api/users/abc').set(authHeader(admin)).send({ isActive: false });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('ID nhân viên không hợp lệ');
  });

  test('nhân viên không tồn tại trả 404', async () => {
    const res = await request(app)
      .post('/api/users/64b7f0c2a1b2c3d4e5f60718/reset-password')
      .set(authHeader(admin))
      .send({ newPassword: '12345678' });

    expect(res.status).toBe(404);
  });

  test('isActive không phải boolean trả 400', async () => {
    const cashier = await createUser('Cashier');

    const res = await request(app).patch(`/api/users/${cashier._id}`).set(authHeader(admin)).send({ isActive: 'false' });

    expect(res.status).toBe(400);
  });
});
