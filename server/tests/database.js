import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { afterAll, beforeAll } from 'vitest';

// Each test file gets its own database, which is dropped afterwards.
export function useTestDatabase() {
  const server = process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017';

  beforeAll(async () => {
    const dbName = `cricket_test_${randomUUID().slice(0, 8)}`;
    await mongoose.connect(server, { dbName, serverSelectionTimeoutMS: 5000 });
    await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
}
