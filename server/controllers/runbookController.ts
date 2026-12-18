import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import type { z } from 'zod';
import type { ValidatedRequest } from '../middleware/validate.ts';
import { Runbook } from '../models/Runbook.ts';
import { Service } from '../models/Service.ts';
import type {
  createRunbookSchema,
  idParamSchema,
  runbookQuerySchema,
  updateRunbookSchema,
} from '../schemas/validation.ts';
import { AppError, escapeRegExp } from '../utils/errors.ts';

type CreateRunbookInput = z.infer<typeof createRunbookSchema>;
type UpdateRunbookInput = z.infer<typeof updateRunbookSchema>;
type RunbookQueryInput = z.infer<typeof runbookQuerySchema>;
type IdParam = z.infer<typeof idParamSchema>;

function serializeRunbook(doc: Record<string, unknown>) {
  const { serviceId, ...rest } = doc;
  const service =
    serviceId && typeof serviceId === 'object' && '_id' in serviceId
      ? {
          ...(serviceId as Record<string, unknown>),
          _id: String((serviceId as { _id: unknown })._id),
        }
      : null;

  return {
    ...rest,
    _id: String(doc._id),
    serviceId: service ? service._id : serviceId ? String(serviceId) : null,
    service,
  };
}

export async function listRunbooks(req: Request, res: Response): Promise<void> {
  const query = ((req as ValidatedRequest).validatedQuery ?? {}) as RunbookQueryInput;
  const filter: Record<string, unknown> = {};

  if (query.serviceId && query.serviceId !== 'all') {
    filter.serviceId = new mongoose.Types.ObjectId(query.serviceId);
  }
  if (query.search) {
    const regex = new RegExp(escapeRegExp(query.search), 'i');
    filter.$or = [{ title: regex }, { trigger: regex }, { owner: regex }, { notes: regex }];
  }

  const items = await Runbook.find(filter)
    .populate('serviceId', 'name slug team environment tier')
    .sort({ updatedAt: -1 })
    .lean();

  res.json({
    items: items.map((item) => serializeRunbook(item as unknown as Record<string, unknown>)),
  });
}

export async function createRunbook(req: Request, res: Response): Promise<void> {
  const input = (req as ValidatedRequest).validatedBody as CreateRunbookInput;

  if (input.serviceId) {
    const exists = await Service.exists({ _id: input.serviceId });
    if (!exists) {
      throw new AppError(400, 'SERVICE_NOT_FOUND', 'Selected service does not exist.');
    }
  }

  const created = await Runbook.create({
    title: input.title,
    serviceId: input.serviceId ?? null,
    trigger: input.trigger,
    owner: input.owner,
    steps: input.steps,
    notes: input.notes,
  });

  const populated = await Runbook.findById(created._id)
    .populate('serviceId', 'name slug team environment tier')
    .lean();

  res.status(201).json({
    item: serializeRunbook((populated ?? created.toObject()) as unknown as Record<string, unknown>),
  });
}

export async function updateRunbook(req: Request, res: Response): Promise<void> {
  const { id } = (req as ValidatedRequest).validatedParams as IdParam;
  const input = (req as ValidatedRequest).validatedBody as UpdateRunbookInput;

  const updates: Record<string, unknown> = {};
  if (input.title !== undefined) updates.title = input.title;
  if (input.serviceId !== undefined) {
    if (input.serviceId) {
      const exists = await Service.exists({ _id: input.serviceId });
      if (!exists) {
        throw new AppError(400, 'SERVICE_NOT_FOUND', 'Selected service does not exist.');
      }
      updates.serviceId = input.serviceId;
    } else {
      updates.serviceId = null;
    }
  }
  if (input.trigger !== undefined) updates.trigger = input.trigger;
  if (input.owner !== undefined) updates.owner = input.owner;
  if (input.steps !== undefined) updates.steps = input.steps;
  if (input.notes !== undefined) updates.notes = input.notes;

  const updated = await Runbook.findByIdAndUpdate(
    id,
    { $set: updates },
    { returnDocument: 'after', runValidators: true },
  )
    .populate('serviceId', 'name slug team environment tier')
    .lean();

  if (!updated) {
    throw new AppError(404, 'RUNBOOK_NOT_FOUND', 'Runbook not found.');
  }

  res.json({
    item: serializeRunbook(updated as unknown as Record<string, unknown>),
  });
}

export async function deleteRunbook(req: Request, res: Response): Promise<void> {
  const { id } = (req as ValidatedRequest).validatedParams as IdParam;
  const deleted = await Runbook.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw new AppError(404, 'RUNBOOK_NOT_FOUND', 'Runbook not found.');
  }

  res.json({ deletedId: deleted._id.toString() });
}
