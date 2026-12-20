import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';

// Mỗi file test dùng một database riêng nên các file không ảnh hưởng nhau.
export const connectTestDb = async () => {
  await mongoose.connect(process.env.MONGO_TEST_URI, {
    dbName: `test_${randomUUID().replaceAll('-', '')}`,
  });
  // Tạo index (unique...) trước khi test chạy.
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
};

export const clearTestDb = async () => {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((collection) => collection.deleteMany({})));
};

export const closeTestDb = async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
};
