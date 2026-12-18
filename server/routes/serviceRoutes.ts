import { Router } from 'express';
import {
  createService,
  deleteService,
  listServices,
  updateService,
} from '../controllers/serviceController.ts';
import { asyncHandler } from '../middleware/asyncHandler.ts';
import { validate } from '../middleware/validate.ts';
import {
  createServiceSchema,
  idParamSchema,
  serviceQuerySchema,
  updateServiceSchema,
} from '../schemas/validation.ts';

export const serviceRoutes = Router();

serviceRoutes.get('/', validate({ query: serviceQuerySchema }), asyncHandler(listServices));
serviceRoutes.post('/', validate({ body: createServiceSchema }), asyncHandler(createService));
serviceRoutes.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateServiceSchema }),
  asyncHandler(updateService),
);
serviceRoutes.delete('/:id', validate({ params: idParamSchema }), asyncHandler(deleteService));
