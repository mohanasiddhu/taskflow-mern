import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDatabase } from './server/config/db.ts';
import { createApiApp } from './server/app.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveListenPort(): number {
  const envPort = process.env.PORT?.trim();
  const nginxPort = process.env.NGINX_PORT?.trim();
  const defaultPort = process.env.DEFAULT_APP_PORT?.trim() || '3000';

  const chosen =
    envPort && nginxPort && envPort === nginxPort ? defaultPort : envPort || defaultPort;

  const parsed = Number.parseInt(chosen, 10);
  return Number.isNaN(parsed) ? 3000 : parsed;
}

async function startServer(): Promise<void> {
  await connectDatabase();

  const app = createApiApp();
  const isProd = process.env.NODE_ENV === 'production';
  const port = resolveListenPort();

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.resolve(distDir, 'index.html'));
      });
    }
  }

  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`[TaskFlow] Server listening on http://0.0.0.0:${port}`);
  });

  const shutdown = () => {
    server.close(() => {
      process.exit(0);
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((error) => {
  console.error('[TaskFlow] Failed to start server:', error);
  process.exit(1);
});
