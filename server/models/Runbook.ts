import mongoose, { Schema } from 'mongoose';

export interface RunbookDoc {
  _id: mongoose.Types.ObjectId;
  title: string;
  serviceId: mongoose.Types.ObjectId | null;
  trigger: string;
  owner: string;
  steps: string[];
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}

const runbookSchema = new Schema<RunbookDoc>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    serviceId: {
      type: Schema.Types.ObjectId,
      ref: 'Service',
      default: null,
      index: true,
    },
    trigger: {
      type: String,
      required: true,
      trim: true,
      maxlength: 260,
    },
    owner: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    steps: {
      type: [String],
      required: true,
      validate: {
        validator: (items: string[]) => items.length >= 1 && items.length <= 30,
        message: 'A runbook must contain between 1 and 30 steps.',
      },
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: '',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

runbookSchema.index({ updatedAt: -1 });

export const Runbook =
  (mongoose.models.Runbook as mongoose.Model<RunbookDoc> | undefined) ??
  mongoose.model<RunbookDoc>('Runbook', runbookSchema);
