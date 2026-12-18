import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './server/app.ts';
import { connectDatabase, disconnectDatabase, getDatabaseMode } from './server/config/db.ts';
import { env } from './server/config/env.ts';
import { seedIfEmpty } from './server/utils/seed.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  await connectDatabase();
  const seeded = await seedIfEmpty();

  const app = createApp();

  if (!env.isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexPath = path.resolve(distDir, 'index.html');

    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir, { index: false }));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api')) {
          next();
          return;
        }
        if (!indexPath.startsWith(distDir + path.sep) || !fs.existsSync(indexPath)) {
          res.status(404).send('Frontend build not found. Run npm run build first.');
          return;
        }
        res.sendFile(indexPath);
      });
    }
  }

  const server = app.listen(env.port, '0.0.0.0', () => {
    const storageNote =
      getDatabaseMode() === 'external'
        ? 'external MongoDB (MONGODB_URI)'
        : 'embedded MongoDB (set MONGODB_URI for persistent storage)';
    console.log(`Runlog listening on http://localhost:${env.port} using ${storageNote}`);
    if (seeded) {
      console.log('Initialized empty database with sample engineering records.');
    }
  });

  const shutdown = async (signal: string) => {
    console.log(`Received ${signal}. Closing server...`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
}

startServer().catch((err) => {
  console.error('Failed to start Runlog server:', err);
  process.exit(1);
});
