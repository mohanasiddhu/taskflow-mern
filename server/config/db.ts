import mongoose from 'mongoose';

let mongoConnected = false;

export function isMongoConnected(): boolean {
  return mongoConnected && mongoose.connection.readyState === 1;
}

export async function connectDatabase(): Promise<'mongodb' | 'local'> {
  const uri = process.env.MONGODB_URI?.trim();

  if (!uri || process.env.NODE_ENV === 'test') {
    mongoConnected = false;
    return 'local';
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    mongoConnected = true;
    console.log('[TaskFlow] Connected to MongoDB Atlas via Mongoose');
    return 'mongodb';
  } catch (error) {
    mongoConnected = false;
    console.warn(
      '[TaskFlow] MongoDB connection unavailable, running with local persistent store:',
      error instanceof Error ? error.message : 'Unknown error'
    );
    return 'local';
  }
}
