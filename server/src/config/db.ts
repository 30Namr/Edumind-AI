import mongoose from 'mongoose';
import { env } from './env';

export async function connectDatabase(): Promise<void> {
  // Serverless platforms reuse warm instances, so a second call must not open a second connection.
  if (mongoose.connection.readyState === 1) return;

  mongoose.set('strictQuery', true);
  // Fail fast (instead of hanging ~30s) when the database is unreachable or misconfigured.
  await mongoose.connect(env.mongodbUri, { serverSelectionTimeoutMS: 8000 });
  console.log(`[EduMind DB] Connected to MongoDB: ${mongoose.connection.name}`);
}
