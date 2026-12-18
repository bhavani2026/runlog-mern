import mongoose from 'mongoose';
import { z } from 'zod';
import { ACTION_PRIORITIES, ACTION_STATUSES } from '../models/ActionItem.ts';
import { INCIDENT_SEVERITIES, INCIDENT_STATUSES, TIMELINE_KINDS } from '../models/Incident.ts';
import { SERVICE_ENVIRONMENTS, SERVICE_TIERS } from '../models/Service.ts';

export const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Must be a valid 24-character identifier.')
  .refine((value) => mongoose.isValidObjectId(value), 'Invalid identifier.');

export const idParamSchema = z.object({
  id: objectIdSchema,
});

const safeOptionalUrlSchema = z
  .string()
  .trim()
  .max(300, 'URL must be 300 characters or fewer.')
  .refine((value) => {
    if (!value) {
      return true;
    }
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'URL must start with http:// or https://.')
  .optional()
  .default('');

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, 'Slug must be at least 2 characters.')
  .max(80, 'Slug must be 80 characters or fewer.')
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and hyphens only.');

const optionalDateStringSchema = z
  .union([z.string().trim(), z.null()])
  .transform((value) => {
    if (!value) {
      return null;
    }
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      return 'INVALID_DATE' as const;
    }
    return parsed;
  })
  .refine((value) => value !== 'INVALID_DATE', 'Must be a valid date.')
  .optional();

export const createServiceSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(80),
  slug: slugSchema,
  team: z.string().trim().min(2, 'Owner team is required.').max(60),
  environment: z.enum(SERVICE_ENVIRONMENTS).default('production'),
  tier: z.enum(SERVICE_TIERS).default('tier-2'),
  description: z.string().trim().max(400).optional().default(''),
  repoUrl: safeOptionalUrlSchema,
});

export const updateServiceSchema = createServiceSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  'Provide at least one field to update.',
);

export const serviceQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  environment: z.enum(SERVICE_ENVIRONMENTS).optional(),
  tier: z.enum(SERVICE_TIERS).optional(),
});

export const createIncidentSchema = z.object({
  title: z.string().trim().min(4, 'Title must be at least 4 characters.').max(140),
  summary: z.string().trim().min(8, 'Summary must be at least 8 characters.').max(2000),
  impact: z.string().trim().max(500).optional().default(''),
  rootCause: z.string().trim().max(1500).optional().default(''),
  serviceId: objectIdSchema,
  severity: z.enum(INCIDENT_SEVERITIES).default('sev3'),
  status: z.enum(INCIDENT_STATUSES).default('investigating'),
  assignee: z.string().trim().max(60).optional().default('Unassigned'),
  startedAt: optionalDateStringSchema,
  reporter: z.string().trim().max(60).optional().default('On-call engineer'),
});

export const updateIncidentSchema = z
  .object({
    title: z.string().trim().min(4).max(140).optional(),
    summary: z.string().trim().min(8).max(2000).optional(),
    impact: z.string().trim().max(500).optional(),
    rootCause: z.string().trim().max(1500).optional(),
    serviceId: objectIdSchema.optional(),
    severity: z.enum(INCIDENT_SEVERITIES).optional(),
    status: z.enum(INCIDENT_STATUSES).optional(),
    assignee: z.string().trim().min(1).max(60).optional(),
    updatedBy: z.string().trim().min(1).max(60).optional(),
  })
  .refine((data) => {
    const keys = Object.keys(data).filter((key) => key !== 'updatedBy');
    return keys.length > 0;
  }, 'Provide at least one field to update.');

export const incidentQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum([...INCIDENT_STATUSES, 'open', 'all']).optional(),
  severity: z.enum([...INCIDENT_SEVERITIES, 'all']).optional(),
  serviceId: z.string().trim().optional().refine(
    (value) => !value || value === 'all' || mongoose.isValidObjectId(value),
    'Invalid service filter.',
  ),
});

export const addTimelineEntrySchema = z.object({
  author: z.string().trim().min(1, 'Author name is required.').max(60),
  message: z.string().trim().min(2, 'Update message cannot be empty.').max(1000),
  kind: z.enum(TIMELINE_KINDS).default('update'),
});

export const createActionItemSchema = z.object({
  incidentId: objectIdSchema,
  title: z.string().trim().min(3, 'Title must be at least 3 characters.').max(160),
  notes: z.string().trim().max(1000).optional().default(''),
  owner: z.string().trim().min(1, 'Owner is required.').max(60),
  priority: z.enum(ACTION_PRIORITIES).default('medium'),
  status: z.enum(ACTION_STATUSES).default('open'),
  dueDate: optionalDateStringSchema,
});

export const updateActionItemSchema = z
  .object({
    title: z.string().trim().min(3).max(160).optional(),
    notes: z.string().trim().max(1000).optional(),
    owner: z.string().trim().min(1).max(60).optional(),
    priority: z.enum(ACTION_PRIORITIES).optional(),
    status: z.enum(ACTION_STATUSES).optional(),
    dueDate: optionalDateStringSchema,
  })
  .refine(
    (data) => Object.values(data).some((value) => value !== undefined),
    'Provide at least one field to update.',
  );

export const actionItemQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum([...ACTION_STATUSES, 'all']).optional(),
  priority: z.enum([...ACTION_PRIORITIES, 'all']).optional(),
  incidentId: z.string().trim().optional().refine(
    (value) => !value || value === 'all' || mongoose.isValidObjectId(value),
    'Invalid incident filter.',
  ),
});

export const createRunbookSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters.').max(140),
  serviceId: z
    .union([objectIdSchema, z.literal(''), z.null()])
    .optional()
    .transform((value) => (value ? value : null)),
  trigger: z.string().trim().min(3, 'Trigger description is required.').max(260),
  owner: z.string().trim().min(1, 'Owner is required.').max(60),
  steps: z
    .array(z.string().trim().min(2, 'Each step must be at least 2 characters.').max(400))
    .min(1, 'Add at least one checklist step.')
    .max(30, 'Maximum 30 steps per runbook.'),
  notes: z.string().trim().max(1500).optional().default(''),
});

export const updateRunbookSchema = createRunbookSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  'Provide at least one field to update.',
);

export const runbookQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  serviceId: z.string().trim().optional().refine(
    (value) => !value || value === 'all' || mongoose.isValidObjectId(value),
    'Invalid service filter.',
  ),
});
