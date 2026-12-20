import { MongoMemoryReplSet } from 'mongodb-memory-server';

// Một replica set chạy trong bộ nhớ cho cả lượt test, để transaction hoạt động như trên Atlas.
export default async function setup({ provide }) {
  const replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });
  provide('mongoUri', replSet.getUri());

  return async () => {
    await replSet.stop();
  };
}
