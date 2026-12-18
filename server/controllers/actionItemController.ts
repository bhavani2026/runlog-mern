import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import type { z } from 'zod';
import type { ValidatedRequest } from '../middleware/validate.ts';
import { ActionItem } from '../models/ActionItem.ts';
import { Incident } from '../models/Incident.ts';
import type {
  actionItemQuerySchema,
  createActionItemSchema,
  idParamSchema,
  updateActionItemSchema,
} from '../schemas/validation.ts';
import { AppError, escapeRegExp } from '../utils/errors.ts';

type CreateActionInput = z.infer<typeof createActionItemSchema>;
type UpdateActionInput = z.infer<typeof updateActionItemSchema>;
type ActionQueryInput = z.infer<typeof actionItemQuerySchema>;
type IdParam = z.infer<typeof idParamSchema>;

function serializeActionItem(doc: Record<string, unknown>) {
  const { incidentId, ...rest } = doc;
  const incident =
    incidentId && typeof incidentId === 'object' && '_id' in incidentId
      ? {
          ...(incidentId as Record<string, unknown>),
          _id: String((incidentId as { _id: unknown })._id),
        }
      : null;

  return {
    ...rest,
    _id: String(doc._id),
    incidentId: incident ? incident._id : incidentId ? String(incidentId) : '',
    incident,
  };
}

export async function listActionItems(req: Request, res: Response): Promise<void> {
  const query = ((req as ValidatedRequest).validatedQuery ?? {}) as ActionQueryInput;
  const filter: Record<string, unknown> = {};

  if (query.status && query.status !== 'all') {
    filter.status = query.status;
  }
  if (query.priority && query.priority !== 'all') {
    filter.priority = query.priority;
  }
  if (query.incidentId && query.incidentId !== 'all') {
    filter.incidentId = new mongoose.Types.ObjectId(query.incidentId);
  }
  if (query.search) {
    const regex = new RegExp(escapeRegExp(query.search), 'i');
    filter.$or = [{ title: regex }, { owner: regex }, { notes: regex }];
  }

  const items = await ActionItem.find(filter)
    .populate('incidentId', 'key title severity status')
    .sort({ status: 1, dueDate: 1, createdAt: -1 })
    .lean();

  res.json({
    items: items.map((item) => serializeActionItem(item as unknown as Record<string, unknown>)),
  });
}

export async function createActionItem(req: Request, res: Response): Promise<void> {
  const input = (req as ValidatedRequest).validatedBody as CreateActionInput;

  const incidentExists = await Incident.exists({ _id: input.incidentId });
  if (!incidentExists) {
    throw new AppError(400, 'INCIDENT_NOT_FOUND', 'Referenced incident does not exist.');
  }

  const created = await ActionItem.create({
    incidentId: input.incidentId,
    title: input.title,
    notes: input.notes,
    owner: input.owner,
    priority: input.priority,
    status: input.status,
    dueDate: input.dueDate ?? null,
  });

  const populated = await ActionItem.findById(created._id)
    .populate('incidentId', 'key title severity status')
    .lean();

  res.status(201).json({
    item: serializeActionItem((populated ?? created.toObject()) as unknown as Record<string, unknown>),
  });
}

export async function updateActionItem(req: Request, res: Response): Promise<void> {
  const { id } = (req as ValidatedRequest).validatedParams as IdParam;
  const input = (req as ValidatedRequest).validatedBody as UpdateActionInput;

  const updates: Record<string, unknown> = {};
  if (input.title !== undefined) updates.title = input.title;
  if (input.notes !== undefined) updates.notes = input.notes;
  if (input.owner !== undefined) updates.owner = input.owner;
  if (input.priority !== undefined) updates.priority = input.priority;
  if (input.status !== undefined) updates.status = input.status;
  if (input.dueDate !== undefined) updates.dueDate = input.dueDate;

  const updated = await ActionItem.findByIdAndUpdate(
    id,
    { $set: updates },
    { returnDocument: 'after', runValidators: true },
  )
    .populate('incidentId', 'key title severity status')
    .lean();

  if (!updated) {
    throw new AppError(404, 'ACTION_ITEM_NOT_FOUND', 'Action item not found.');
  }

  res.json({
    item: serializeActionItem(updated as unknown as Record<string, unknown>),
  });
}

export async function deleteActionItem(req: Request, res: Response): Promise<void> {
  const { id } = (req as ValidatedRequest).validatedParams as IdParam;
  const deleted = await ActionItem.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw new AppError(404, 'ACTION_ITEM_NOT_FOUND', 'Action item not found.');
  }

  res.json({ deletedId: deleted._id.toString() });
}
