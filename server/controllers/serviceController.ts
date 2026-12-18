import type { Request, Response } from 'express';
import type { ValidatedRequest } from '../middleware/validate.ts';
import { Incident } from '../models/Incident.ts';
import { Runbook } from '../models/Runbook.ts';
import { Service } from '../models/Service.ts';
import type { z } from 'zod';
import type {
  createServiceSchema,
  idParamSchema,
  serviceQuerySchema,
  updateServiceSchema,
} from '../schemas/validation.ts';
import { AppError, escapeRegExp } from '../utils/errors.ts';

type CreateServiceInput = z.infer<typeof createServiceSchema>;
type UpdateServiceInput = z.infer<typeof updateServiceSchema>;
type ServiceQueryInput = z.infer<typeof serviceQuerySchema>;
type IdParam = z.infer<typeof idParamSchema>;

export async function listServices(req: Request, res: Response): Promise<void> {
  const query = ((req as ValidatedRequest).validatedQuery ?? {}) as ServiceQueryInput;
  const filter: Record<string, unknown> = {};

  if (query.environment) {
    filter.environment = query.environment;
  }
  if (query.tier) {
    filter.tier = query.tier;
  }
  if (query.search) {
    const regex = new RegExp(escapeRegExp(query.search), 'i');
    filter.$or = [{ name: regex }, { slug: regex }, { team: regex }, { description: regex }];
  }

  const [services, openIncidentCounts, totalIncidentCounts, runbookCounts] = await Promise.all([
    Service.find(filter).sort({ tier: 1, name: 1 }).lean(),
    Incident.aggregate<{ _id: string; count: number }>([
      { $match: { status: { $ne: 'resolved' } } },
      { $group: { _id: '$serviceId', count: { $sum: 1 } } },
    ]),
    Incident.aggregate<{ _id: string; count: number }>([
      { $group: { _id: '$serviceId', count: { $sum: 1 } } },
    ]),
    Runbook.aggregate<{ _id: string | null; count: number }>([
      { $match: { serviceId: { $ne: null } } },
      { $group: { _id: '$serviceId', count: { $sum: 1 } } },
    ]),
  ]);

  const openMap = new Map(openIncidentCounts.map((row) => [String(row._id), row.count]));
  const totalMap = new Map(totalIncidentCounts.map((row) => [String(row._id), row.count]));
  const runbookMap = new Map(runbookCounts.map((row) => [String(row._id), row.count]));

  res.json({
    items: services.map((service) => {
      const id = service._id.toString();
      return {
        ...service,
        _id: id,
        openIncidents: openMap.get(id) ?? 0,
        totalIncidents: totalMap.get(id) ?? 0,
        runbookCount: runbookMap.get(id) ?? 0,
      };
    }),
  });
}

export async function createService(req: Request, res: Response): Promise<void> {
  const input = (req as ValidatedRequest).validatedBody as CreateServiceInput;
  const created = await Service.create({
    name: input.name,
    slug: input.slug,
    team: input.team,
    environment: input.environment,
    tier: input.tier,
    description: input.description,
    repoUrl: input.repoUrl,
  });

  res.status(201).json({
    item: {
      ...created.toObject(),
      _id: created._id.toString(),
      openIncidents: 0,
      totalIncidents: 0,
      runbookCount: 0,
    },
  });
}

export async function updateService(req: Request, res: Response): Promise<void> {
  const { id } = (req as ValidatedRequest).validatedParams as IdParam;
  const input = (req as ValidatedRequest).validatedBody as UpdateServiceInput;

  const updates: Record<string, unknown> = {};
  if (input.name !== undefined) updates.name = input.name;
  if (input.slug !== undefined) updates.slug = input.slug;
  if (input.team !== undefined) updates.team = input.team;
  if (input.environment !== undefined) updates.environment = input.environment;
  if (input.tier !== undefined) updates.tier = input.tier;
  if (input.description !== undefined) updates.description = input.description;
  if (input.repoUrl !== undefined) updates.repoUrl = input.repoUrl;

  const updated = await Service.findByIdAndUpdate(
    id,
    { $set: updates },
    { returnDocument: 'after', runValidators: true },
  ).lean();

  if (!updated) {
    throw new AppError(404, 'SERVICE_NOT_FOUND', 'Service not found.');
  }

  res.json({ item: { ...updated, _id: updated._id.toString() } });
}

export async function deleteService(req: Request, res: Response): Promise<void> {
  const { id } = (req as ValidatedRequest).validatedParams as IdParam;

  const linkedIncidents = await Incident.countDocuments({ serviceId: id });
  if (linkedIncidents > 0) {
    throw new AppError(
      409,
      'SERVICE_IN_USE',
      `Cannot delete this service because ${linkedIncidents} incident${linkedIncidents === 1 ? ' references' : 's reference'} it. Reassign or delete those incidents first.`,
    );
  }

  const deleted = await Service.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw new AppError(404, 'SERVICE_NOT_FOUND', 'Service not found.');
  }

  await Runbook.updateMany({ serviceId: id }, { $set: { serviceId: null } });

  res.json({ deletedId: deleted._id.toString() });
}
