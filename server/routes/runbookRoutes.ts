import { Router } from 'express';
import {
  createRunbook,
  deleteRunbook,
  listRunbooks,
  updateRunbook,
} from '../controllers/runbookController.ts';
import { asyncHandler } from '../middleware/asyncHandler.ts';
import { validate } from '../middleware/validate.ts';
import {
  createRunbookSchema,
  idParamSchema,
  runbookQuerySchema,
  updateRunbookSchema,
} from '../schemas/validation.ts';

export const runbookRoutes = Router();

runbookRoutes.get('/', validate({ query: runbookQuerySchema }), asyncHandler(listRunbooks));
runbookRoutes.post('/', validate({ body: createRunbookSchema }), asyncHandler(createRunbook));
runbookRoutes.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateRunbookSchema }),
  asyncHandler(updateRunbook),
);
runbookRoutes.delete('/:id', validate({ params: idParamSchema }), asyncHandler(deleteRunbook));
