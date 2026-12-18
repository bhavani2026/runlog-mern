import mongoose, { Schema } from 'mongoose';

export const INCIDENT_SEVERITIES = ['sev1', 'sev2', 'sev3', 'sev4'] as const;
export type IncidentSeverity = (typeof INCIDENT_SEVERITIES)[number];

export const INCIDENT_STATUSES = ['investigating', 'identified', 'monitoring', 'resolved'] as const;
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];

export const TIMELINE_KINDS = ['update', 'status', 'mitigation', 'note'] as const;
export type TimelineKind = (typeof TIMELINE_KINDS)[number];

export interface TimelineEntry {
  _id: mongoose.Types.ObjectId;
  author: string;
  message: string;
  kind: TimelineKind;
  createdAt: Date;
}

export interface IncidentDoc {
  _id: mongoose.Types.ObjectId;
  key: string;
  title: string;
  summary: string;
  impact: string;
  rootCause: string;
  serviceId: mongoose.Types.ObjectId;
  severity: IncidentSeverity;
  status: IncidentStatus;
  assignee: string;
  startedAt: Date;
  resolvedAt: Date | null;
  timeline: TimelineEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const timelineEntrySchema = new Schema<TimelineEntry>(
  {
    author: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    kind: {
      type: String,
      enum: TIMELINE_KINDS,
      required: true,
      default: 'update',
    },
    createdAt: {
      type: Date,
      required: true,
      default: () => new Date(),
    },
  },
  { versionKey: false },
);

const incidentSchema = new Schema<IncidentDoc>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    impact: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    rootCause: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: '',
    },
    serviceId: {
      type: Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
      index: true,
    },
    severity: {
      type: String,
      enum: INCIDENT_SEVERITIES,
      required: true,
      default: 'sev3',
    },
    status: {
      type: String,
      enum: INCIDENT_STATUSES,
      required: true,
      default: 'investigating',
    },
    assignee: {
      type: String,
      trim: true,
      maxlength: 60,
      default: 'Unassigned',
    },
    startedAt: {
      type: Date,
      required: true,
      default: () => new Date(),
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    timeline: {
      type: [timelineEntrySchema],
      default: [],
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

incidentSchema.index({ status: 1, severity: 1, updatedAt: -1 });
incidentSchema.index({ createdAt: -1 });

export const Incident =
  (mongoose.models.Incident as mongoose.Model<IncidentDoc> | undefined) ??
  mongoose.model<IncidentDoc>('Incident', incidentSchema);
