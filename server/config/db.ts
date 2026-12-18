import mongoose from 'mongoose';
import type { MongoMemoryServer } from 'mongodb-memory-server';
import { env } from './env.ts';

let memoryServer: MongoMemoryServer | null = null;
let activeMode: 'external' | 'memory' = 'external';

export function getDatabaseMode(): 'external' | 'memory' {
  return activeMode;
}

export async function connectDatabase(overrideUri?: string): Promise<void> {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  mongoose.set('strictQuery', true);
  mongoose.set('sanitizeFilter', true);

  const configuredUri = (overrideUri ?? env.mongodbUri).trim();

  if (configuredUri) {
    activeMode = 'external';
    await mongoose.connect(configuredUri, {
      serverSelectionTimeoutMS: 8000,
    });
    return;
  }

  // Fallback to a real embedded MongoDB binary when MONGODB_URI is unset
  // so local evaluation and automated tests run against genuine MongoDB.
  const { MongoMemoryServer: MemoryServer } = await import('mongodb-memory-server');
  memoryServer = await MemoryServer.create({
    instance: {
      dbName: 'runlog',
    },
  });
  activeMode = 'memory';
  await mongoose.connect(memoryServer.getUri(), {
    serverSelectionTimeoutMS: 8000,
  });
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
