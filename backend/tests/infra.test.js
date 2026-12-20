import mongoose from 'mongoose';
import { connectTestDb, closeTestDb } from './helpers/db.js';
import User from '../models/User.js';

beforeAll(connectTestDb);
afterAll(closeTestDb);

// Bảo đảm môi trường test hỗ trợ transaction (bán hàng và hủy đơn cần replica set).
test('replica set trong bộ nhớ chạy được transaction và rollback', async () => {
  const session = await mongoose.startSession();
  await expect(
    session.withTransaction(async () => {
      await User.create([{ username: 'rollback-me', password: 'x', role: 'Cashier' }], { session });
      throw new Error('abort');
    })
  ).rejects.toThrow('abort');
  await session.endSession();

  expect(await User.countDocuments({ username: 'rollback-me' })).toBe(0);
});
