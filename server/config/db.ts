import mongoose from 'mongoose';

let mongoConnected = false;
let connectionPromise: Promise<'mongodb' | 'local'> | null = null;

export function isMongoConnected(): boolean {
  return mongoConnected && mongoose.connection.readyState === 1;
}

export async function connectDatabase(): Promise<'mongodb' | 'local'> {
  if (isMongoConnected()) {
    return 'mongodb';
  }

  const uri = process.env.MONGODB_URI?.trim();

  if (!uri || process.env.NODE_ENV === 'test') {
    mongoConnected = false;
    return 'local';
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  connectionPromise = mongoose
    .connect(uri, {
      serverSelectionTimeoutMS: 5000,
    })
    .then(() => {
      mongoConnected = true;
      console.log('[TaskFlow] Connected to MongoDB Atlas via Mongoose');
      return 'mongodb' as const;
    })
    .catch((error) => {
      mongoConnected = false;
      connectionPromise = null;
      console.warn(
        '[TaskFlow] MongoDB connection unavailable, running with local persistent store:',
        error instanceof Error ? error.message : 'Unknown error'
      );
      return 'local' as const;
    });

  return connectionPromise;
}
