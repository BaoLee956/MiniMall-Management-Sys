import express from 'express';
import request from 'supertest';
import app from '../src/app.js';
import { AppError, asyncHandler, errorHandler } from '../src/core/errors.js';

describe('Xử lý lỗi chung của API', () => {
  test('API không tồn tại trả 404 dạng JSON', async () => {
    const res = await request(app).get('/api/khong-ton-tai');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ success: false, message: expect.any(String), data: null });
  });

  test('body không phải JSON hợp lệ trả 400 dạng JSON', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"username": ');

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
});

describe('AppError, asyncHandler, errorHandler', () => {
  const buildApp = (handler) => {
    const testApp = express();
    testApp.get('/x', asyncHandler(handler));
    testApp.use(errorHandler);
    return testApp;
  };

  test('AppError giữ nguyên mã HTTP và thông báo', async () => {
    const res = await request(buildApp(async () => {
      throw new AppError(409, 'Trùng dữ liệu');
    })).get('/x');

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ success: false, message: 'Trùng dữ liệu', data: null });
  });

  test('lỗi không lường trước trả 500 và không lộ chi tiết', async () => {
    const res = await request(buildApp(async () => {
      throw new Error('connection string leaked');
    })).get('/x');

    expect(res.status).toBe(500);
    expect(res.body.message).not.toContain('leaked');
  });

  test('CastError của Mongoose trả 400', async () => {
    const res = await request(buildApp(async () => {
      const err = new Error('Cast to ObjectId failed');
      err.name = 'CastError';
      throw err;
    })).get('/x');

    expect(res.status).toBe(400);
  });
});
