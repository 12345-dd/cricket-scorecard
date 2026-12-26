import { setTimeout as sleep } from 'node:timers/promises';
import mongoose from 'mongoose';

const RETRY_DELAY_MS = 5000;
const STATES = { 1: 'connected', 2: 'connecting' };

export const getDatabaseState = () => STATES[mongoose.connection.readyState] ?? 'disconnected';

// Mongoose reconnects by itself after a drop, but not when the first attempt fails.
export async function connectDatabase(uri, { signal } = {}) {
  while (!signal?.aborted) {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
      console.log('MongoDB connected');
      return;
    } catch (error) {
      console.error(`MongoDB connection failed, retrying: ${error.message}`);
      await sleep(RETRY_DELAY_MS, undefined, { signal }).catch(() => {});
    }
  }
}

export const disconnectDatabase = () => mongoose.disconnect();
