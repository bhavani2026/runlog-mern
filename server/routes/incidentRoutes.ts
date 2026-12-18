import { Router } from 'express';
import {
  addTimelineEntry,
  createIncident,
  deleteIncident,
  getIncident,
  listIncidents,
  updateIncident,
} from '../controllers/incidentController.ts';
import { asyncHandler } from '../middleware/asyncHandler.ts';
import { validate } from '../middleware/validate.ts';
import {
  addTimelineEntrySchema,
  createIncidentSchema,
  idParamSchema,
  incidentQuerySchema,
  updateIncidentSchema,
} from '../schemas/validation.ts';

export const incidentRoutes = Router();

incidentRoutes.get('/', validate({ query: incidentQuerySchema }), asyncHandler(listIncidents));
incidentRoutes.get('/:id', validate({ params: idParamSchema }), asyncHandler(getIncident));
incidentRoutes.post('/', validate({ body: createIncidentSchema }), asyncHandler(createIncident));
incidentRoutes.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateIncidentSchema }),
  asyncHandler(updateIncident),
);
incidentRoutes.post(
  '/:id/timeline',
  validate({ params: idParamSchema, body: addTimelineEntrySchema }),
  asyncHandler(addTimelineEntry),
);
incidentRoutes.delete('/:id', validate({ params: idParamSchema }), asyncHandler(deleteIncident));
