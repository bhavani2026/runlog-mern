import mongoose, { Schema } from 'mongoose';

export const SERVICE_ENVIRONMENTS = ['production', 'staging', 'shared'] as const;
export type ServiceEnvironment = (typeof SERVICE_ENVIRONMENTS)[number];

export const SERVICE_TIERS = ['tier-1', 'tier-2', 'tier-3'] as const;
export type ServiceTier = (typeof SERVICE_TIERS)[number];

export interface ServiceDoc {
  _id: mongoose.Types.ObjectId;
  name: string;
  slug: string;
  team: string;
  environment: ServiceEnvironment;
  tier: ServiceTier;
  description: string;
  repoUrl: string;
  createdAt: Date;
  updatedAt: Date;
}

const serviceSchema = new Schema<ServiceDoc>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 80,
    },
    team: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    environment: {
      type: String,
      enum: SERVICE_ENVIRONMENTS,
      required: true,
      default: 'production',
    },
    tier: {
      type: String,
      enum: SERVICE_TIERS,
      required: true,
      default: 'tier-2',
    },
    description: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
    repoUrl: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

serviceSchema.index({ team: 1, environment: 1 });

export const Service =
  (mongoose.models.Service as mongoose.Model<ServiceDoc> | undefined) ??
  mongoose.model<ServiceDoc>('Service', serviceSchema);
