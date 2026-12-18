import { Router } from 'express';
import mongoose from 'mongoose';
import { getDatabaseMode } from '../config/db.ts';
import { asyncHandler } from '../middleware/asyncHandler.ts';
import { seedIfEmpty } from '../utils/seed.ts';
import { actionItemRoutes } from './actionItemRoutes.ts';
import { incidentRoutes } from './incidentRoutes.ts';
import { overviewRoutes } from './overviewRoutes.ts';
import { runbookRoutes } from './runbookRoutes.ts';
import { serviceRoutes } from './serviceRoutes.ts';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({
    ok: ready,
    database: ready ? 'connected' : 'disconnected',
    storageMode: getDatabaseMode(),
  });
});

apiRouter.post(
  '/seed',
  asyncHandler(async (_req, res) => {
    const seeded = await seedIfEmpty();
    res.json({
      seeded,
      message: seeded
        ? 'Sample services, incidents, action items, and runbooks have been loaded.'
        : 'Workspace already contains data; nothing was overwritten.',
    });
  }),
);

apiRouter.use('/overview', overviewRoutes);
apiRouter.use('/services', serviceRoutes);
apiRouter.use('/incidents', incidentRoutes);
apiRouter.use('/action-items', actionItemRoutes);
apiRouter.use('/runbooks', runbookRoutes);
