import { MongoMemoryReplSet } from 'mongodb-memory-server';

// Một replica set chạy trong bộ nhớ cho cả lượt test, để transaction hoạt động như trên Atlas.
export default async function globalSetup() {
  const replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });
  globalThis.__MONGO_REPLSET__ = replSet;
  process.env.MONGO_TEST_URI = replSet.getUri();
}
