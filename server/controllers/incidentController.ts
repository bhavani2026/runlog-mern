import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import type { z } from 'zod';
import type { ValidatedRequest } from '../middleware/validate.ts';
import { ActionItem } from '../models/ActionItem.ts';
import { nextSequence } from '../models/Counter.ts';
import { Incident } from '../models/Incident.ts';
import type { IncidentSeverity, IncidentStatus } from '../models/Incident.ts';
import { Runbook } from '../models/Runbook.ts';
import { Service } from '../models/Service.ts';
import type {
  addTimelineEntrySchema,
  createIncidentSchema,
  idParamSchema,
  incidentQuerySchema,
  updateIncidentSchema,
} from '../schemas/validation.ts';
import { AppError, escapeRegExp } from '../utils/errors.ts';

type CreateIncidentInput = z.infer<typeof createIncidentSchema>;
type UpdateIncidentInput = z.infer<typeof updateIncidentSchema>;
type IncidentQueryInput = z.infer<typeof incidentQuerySchema>;
type AddTimelineInput = z.infer<typeof addTimelineEntrySchema>;
type IdParam = z.infer<typeof idParamSchema>;

const STATUS_LABELS: Record<IncidentStatus, string> = {
  investigating: 'Investigating',
  identified: 'Identified',
  monitoring: 'Monitoring',
  resolved: 'Resolved',
};

const SEVERITY_LABELS: Record<IncidentSeverity, string> = {
  sev1: 'Sev 1',
  sev2: 'Sev 2',
  sev3: 'Sev 3',
  sev4: 'Sev 4',
};

function serializeIncident(doc: Record<string, unknown>, extra?: Record<string, unknown>) {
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
    serviceId: service ? service._id : serviceId ? String(serviceId) : '',
    service,
    ...extra,
  };
}

export async function listIncidents(req: Request, res: Response): Promise<void> {
  const query = ((req as ValidatedRequest).validatedQuery ?? {}) as IncidentQueryInput;
  const filter: Record<string, unknown> = {};

  if (query.status === 'open') {
    filter.status = mongoose.trusted({ $ne: 'resolved' });
  } else if (query.status && query.status !== 'all') {
    filter.status = query.status;
  }

  if (query.severity && query.severity !== 'all') {
    filter.severity = query.severity;
  }

  if (query.serviceId && query.serviceId !== 'all') {
    filter.serviceId = new mongoose.Types.ObjectId(query.serviceId);
  }

  if (query.search) {
    const regex = new RegExp(escapeRegExp(query.search), 'i');
    filter.$or = [{ key: regex }, { title: regex }, { summary: regex }, { assignee: regex }];
  }

  const [incidents, actionCounts] = await Promise.all([
    Incident.find(filter)
      .populate('serviceId', 'name slug team environment tier')
      .sort({ createdAt: -1 })
      .lean(),
    ActionItem.aggregate<{ _id: string; open: number; total: number }>([
      {
        $group: {
          _id: '$incidentId',
          total: { $sum: 1 },
          open: {
            $sum: { $cond: [{ $ne: ['$status', 'done'] }, 1, 0] },
          },
        },
      },
    ]),
  ]);

  const countMap = new Map(actionCounts.map((row) => [String(row._id), row]));

  res.json({
    items: incidents.map((incident) => {
      const counts = countMap.get(incident._id.toString());
      return serializeIncident(incident as unknown as Record<string, unknown>, {
        openActionCount: counts?.open ?? 0,
        totalActionCount: counts?.total ?? 0,
        timelineCount: incident.timeline.length,
      });
    }),
  });
}

export async function getIncident(req: Request, res: Response): Promise<void> {
  const { id } = (req as ValidatedRequest).validatedParams as IdParam;

  const incident = await Incident.findById(id)
    .populate('serviceId', 'name slug team environment tier repoUrl')
    .lean();

  if (!incident) {
    throw new AppError(404, 'INCIDENT_NOT_FOUND', 'Incident not found.');
  }

  const serviceObj = incident.serviceId as unknown as { _id?: mongoose.Types.ObjectId } | null;
  const [actionItems, runbooks] = await Promise.all([
    ActionItem.find({ incidentId: incident._id }).sort({ status: 1, dueDate: 1 }).lean(),
    serviceObj?._id
      ? Runbook.find({ serviceId: serviceObj._id })
          .select('title trigger owner steps updatedAt')
          .sort({ updatedAt: -1 })
          .lean()
      : Promise.resolve([]),
  ]);

  res.json({
    item: serializeIncident(incident as unknown as Record<string, unknown>),
    actionItems: actionItems.map((item) => ({ ...item, _id: item._id.toString() })),
    relatedRunbooks: runbooks.map((book) => ({ ...book, _id: book._id.toString() })),
  });
}

export async function createIncident(req: Request, res: Response): Promise<void> {
  const input = (req as ValidatedRequest).validatedBody as CreateIncidentInput;

  const serviceExists = await Service.exists({ _id: input.serviceId });
  if (!serviceExists) {
    throw new AppError(400, 'SERVICE_NOT_FOUND', 'Selected service does not exist.');
  }

  const seq = await nextSequence('incident', 100);
  const key = `INC-${seq}`;
  const startedAt = input.startedAt ?? new Date();
  const resolvedAt = input.status === 'resolved' ? new Date() : null;
  const author = input.reporter?.trim() || 'On-call engineer';

  const created = await Incident.create({
    key,
    title: input.title,
    summary: input.summary,
    impact: input.impact,
    rootCause: input.rootCause,
    serviceId: input.serviceId,
    severity: input.severity,
    status: input.status,
    assignee: input.assignee?.trim() || 'Unassigned',
    startedAt,
    resolvedAt,
    timeline: [
      {
        author,
        kind: 'status',
        message: `Incident opened with severity ${SEVERITY_LABELS[input.severity]} (${STATUS_LABELS[input.status]}).`,
        createdAt: new Date(),
      },
    ],
  });

  const populated = await Incident.findById(created._id)
    .populate('serviceId', 'name slug team environment tier')
    .lean();

  res.status(201).json({
    item: serializeIncident((populated ?? created.toObject()) as unknown as Record<string, unknown>, {
      openActionCount: 0,
      totalActionCount: 0,
      timelineCount: 1,
    }),
  });
}

export async function updateIncident(req: Request, res: Response): Promise<void> {
  const { id } = (req as ValidatedRequest).validatedParams as IdParam;
  const input = (req as ValidatedRequest).validatedBody as UpdateIncidentInput;

  const incident = await Incident.findById(id);
  if (!incident) {
    throw new AppError(404, 'INCIDENT_NOT_FOUND', 'Incident not found.');
  }

  if (input.serviceId !== undefined && input.serviceId !== incident.serviceId.toString()) {
    const serviceExists = await Service.exists({ _id: input.serviceId });
    if (!serviceExists) {
      throw new AppError(400, 'SERVICE_NOT_FOUND', 'Selected service does not exist.');
    }
    incident.serviceId = new mongoose.Types.ObjectId(input.serviceId);
  }

  const actor = input.updatedBy?.trim() || 'On-call engineer';
  const previousStatus = incident.status;
  const previousSeverity = incident.severity;

  if (input.title !== undefined) incident.title = input.title;
  if (input.summary !== undefined) incident.summary = input.summary;
  if (input.impact !== undefined) incident.impact = input.impact;
  if (input.rootCause !== undefined) incident.rootCause = input.rootCause;
  if (input.assignee !== undefined) incident.assignee = input.assignee;

  if (input.severity !== undefined && input.severity !== previousSeverity) {
    incident.severity = input.severity;
    incident.timeline.push({
      _id: new mongoose.Types.ObjectId(),
      author: actor,
      kind: 'status',
      message: `Severity changed from ${SEVERITY_LABELS[previousSeverity]} to ${SEVERITY_LABELS[input.severity]}.`,
      createdAt: new Date(),
    });
  }

  if (input.status !== undefined && input.status !== previousStatus) {
    incident.status = input.status;
    if (input.status === 'resolved') {
      incident.resolvedAt = new Date();
    } else if (previousStatus === 'resolved') {
      incident.resolvedAt = null;
    }
    incident.timeline.push({
      _id: new mongoose.Types.ObjectId(),
      author: actor,
      kind: 'status',
      message: `Status changed from ${STATUS_LABELS[previousStatus]} to ${STATUS_LABELS[input.status]}.`,
      createdAt: new Date(),
    });
  }

  await incident.save();

  const populated = await Incident.findById(incident._id)
    .populate('serviceId', 'name slug team environment tier repoUrl')
    .lean();

  res.json({
    item: serializeIncident((populated ?? incident.toObject()) as unknown as Record<string, unknown>),
  });
}

export async function addTimelineEntry(req: Request, res: Response): Promise<void> {
  const { id } = (req as ValidatedRequest).validatedParams as IdParam;
  const input = (req as ValidatedRequest).validatedBody as AddTimelineInput;

  const entry = {
    _id: new mongoose.Types.ObjectId(),
    author: input.author,
    message: input.message,
    kind: input.kind,
    createdAt: new Date(),
  };

  const updated = await Incident.findByIdAndUpdate(
    id,
    { $push: { timeline: entry } },
    { returnDocument: 'after', runValidators: true },
  )
    .populate('serviceId', 'name slug team environment tier repoUrl')
    .lean();

  if (!updated) {
    throw new AppError(404, 'INCIDENT_NOT_FOUND', 'Incident not found.');
  }

  res.status(201).json({
    entry: { ...entry, _id: entry._id.toString() },
    item: serializeIncident(updated as unknown as Record<string, unknown>),
  });
}

export async function deleteIncident(req: Request, res: Response): Promise<void> {
  const { id } = (req as ValidatedRequest).validatedParams as IdParam;

  const deleted = await Incident.findByIdAndDelete(id).lean();
  if (!deleted) {
    throw new AppError(404, 'INCIDENT_NOT_FOUND', 'Incident not found.');
  }

  await ActionItem.deleteMany({ incidentId: deleted._id });

  res.json({ deletedId: deleted._id.toString() });
}
