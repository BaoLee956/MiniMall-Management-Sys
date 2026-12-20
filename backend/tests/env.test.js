import { spawnSync } from 'node:child_process';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import { validateEnv } from '../src/core/config/env.js';
import { connectTestDb, closeTestDb } from './helpers/db.js';
import { createUser } from './helpers/factory.js';

// #10: không còn JWT secret mặc định.
describe('validateEnv', () => {
  test('đủ biến thì không có lỗi', () => {
    expect(validateEnv({ MONGODB_URI: 'mongodb://x', JWT_SECRET: 'a-random-secret' })).toEqual([]);
  });

  test('thiếu JWT_SECRET hoặc MONGODB_URI thì báo lỗi', () => {
    expect(validateEnv({ MONGODB_URI: 'mongodb://x' })).toEqual(['Thiếu biến môi trường JWT_SECRET']);
    expect(validateEnv({ JWT_SECRET: 'abc' })).toEqual(['Thiếu biến môi trường MONGODB_URI']);
  });

  test('JWT_SECRET là giá trị mẫu thì báo lỗi', () => {
    expect(validateEnv({ MONGODB_URI: 'mongodb://x', JWT_SECRET: 'your_jwt_secret_key_here' })).toHaveLength(1);
  });
});

test('server.js dừng với mã lỗi khi thiếu JWT_SECRET', () => {
  const env = { ...process.env, MONGODB_URI: 'mongodb://127.0.0.1:1/none', JWT_SECRET: '' };
  const result = spawnSync(process.execPath, ['src/server.js'], { env, encoding: 'utf8', timeout: 20000 });

  expect(result.status).toBe(1);
  expect(result.stderr).toContain('JWT_SECRET');
});

describe('token ký bằng secret cũ "secret_key" bị từ chối', () => {
  beforeAll(connectTestDb);
  afterAll(closeTestDb);

  test('giả mạo token Admin bằng secret mặc định cũ thì nhận 401', async () => {
    const admin = await createUser('Admin');
    const forged = jwt.sign({ id: admin._id, role: 'Admin' }, 'secret_key');

    const res = await request(app).get('/api/users').set({ Authorization: `Bearer ${forged}` });

    expect(res.status).toBe(401);
  });
});
