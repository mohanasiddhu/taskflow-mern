import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import authRoutes from './routes/authRoutes.ts';
import taskRoutes from './routes/taskRoutes.ts';
import projectRoutes from './routes/projectRoutes.ts';
import dashboardRoutes from './routes/dashboardRoutes.ts';
import userRoutes from './routes/userRoutes.ts';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.ts';
import { connectDatabase } from './config/db.ts';

export function createApiApp(): express.Express {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      frameguard: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const allowedOrigins = new Set<string>([
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:5173',
  ]);
  if (process.env.APP_URL) {
    allowedOrigins.add(process.env.APP_URL.replace(/\/$/, ''));
  }

  app.use(
    cors((req, callback) => {
      const origin = req.headers.origin;
      if (!origin) {
        callback(null, { origin: true });
        return;
      }

      const normalized = origin.replace(/\/$/, '');
      const requestHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
        .split(',')[0]
        .trim();

      let isSameHost = false;
      try {
        isSameHost = Boolean(requestHost) && new URL(normalized).host === requestHost;
      } catch {
        isSameHost = false;
      }

      const allowed =
        isSameHost ||
        allowedOrigins.has(normalized) ||
        normalized.endsWith('.run.app') ||
        normalized.endsWith('.vercel.app');

      callback(null, {
        origin: allowed,
        credentials: false,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
      });
    })
  );

  app.use(express.json({ limit: '256kb' }));
  app.use(express.urlencoded({ extended: false, limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      success: true,
      data: {
        service: 'taskflow-api',
        timestamp: new Date().toISOString(),
      },
    });
  });

  app.use('/api', async (_req, _res, next) => {
    try {
      await connectDatabase();
      next();
    } catch (err) {
      next(err);
    }
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/tasks', taskRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/users', userRoutes);

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
