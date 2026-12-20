import request from 'supertest';
import app from '../src/app.js';
import { connectTestDb, clearTestDb, closeTestDb } from './helpers/db.js';
import { createUser, DEFAULT_PASSWORD } from './helpers/factory.js';

beforeAll(connectTestDb);
afterEach(clearTestDb);
afterAll(closeTestDb);

describe('POST /api/auth/login', () => {
  test('đăng nhập đúng mật khẩu trả token và vai trò', async () => {
    const admin = await createUser('Admin', { username: 'admin' });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: DEFAULT_PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.role).toBe('Admin');
    expect(res.body.data.id).toBe(admin._id.toString());
  });

  test('sai mật khẩu trả 401', async () => {
    await createUser('Cashier', { username: 'cashier' });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'cashier', password: 'wrong-password' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });
});
