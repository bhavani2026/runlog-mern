import { Router } from 'express';
import {
  createActionItem,
  deleteActionItem,
  listActionItems,
  updateActionItem,
} from '../controllers/actionItemController.ts';
import { asyncHandler } from '../middleware/asyncHandler.ts';
import { validate } from '../middleware/validate.ts';
import {
  actionItemQuerySchema,
  createActionItemSchema,
  idParamSchema,
  updateActionItemSchema,
} from '../schemas/validation.ts';

export const actionItemRoutes = Router();

actionItemRoutes.get('/', validate({ query: actionItemQuerySchema }), asyncHandler(listActionItems));
actionItemRoutes.post('/', validate({ body: createActionItemSchema }), asyncHandler(createActionItem));
actionItemRoutes.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateActionItemSchema }),
  asyncHandler(updateActionItem),
);
actionItemRoutes.delete('/:id', validate({ params: idParamSchema }), asyncHandler(deleteActionItem));
