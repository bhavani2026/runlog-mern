import mongoose, { Schema } from 'mongoose';

export const ACTION_PRIORITIES = ['high', 'medium', 'low'] as const;
export type ActionPriority = (typeof ACTION_PRIORITIES)[number];

export const ACTION_STATUSES = ['open', 'in_progress', 'done'] as const;
export type ActionStatus = (typeof ACTION_STATUSES)[number];

export interface ActionItemDoc {
  _id: mongoose.Types.ObjectId;
  incidentId: mongoose.Types.ObjectId;
  title: string;
  notes: string;
  owner: string;
  priority: ActionPriority;
  status: ActionStatus;
  dueDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const actionItemSchema = new Schema<ActionItemDoc>(
  {
    incidentId: {
      type: Schema.Types.ObjectId,
      ref: 'Incident',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    owner: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    priority: {
      type: String,
      enum: ACTION_PRIORITIES,
      required: true,
      default: 'medium',
    },
    status: {
      type: String,
      enum: ACTION_STATUSES,
      required: true,
      default: 'open',
    },
    dueDate: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

actionItemSchema.index({ status: 1, dueDate: 1 });

export const ActionItem =
  (mongoose.models.ActionItem as mongoose.Model<ActionItemDoc> | undefined) ??
  mongoose.model<ActionItemDoc>('ActionItem', actionItemSchema);
