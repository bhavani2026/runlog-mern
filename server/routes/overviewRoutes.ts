import { Router } from 'express';
import { getOverview } from '../controllers/overviewController.ts';
import { asyncHandler } from '../middleware/asyncHandler.ts';

export const overviewRoutes = Router();

overviewRoutes.get('/', asyncHandler(getOverview));
