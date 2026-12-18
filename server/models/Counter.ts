import mongoose, { Schema } from 'mongoose';

interface CounterDoc {
  _id: string;
  seq: number;
}

const counterSchema = new Schema<CounterDoc>(
  {
    _id: { type: String, required: true },
    seq: { type: Number, required: true, default: 100 },
  },
  { versionKey: false },
);

export const Counter =
  (mongoose.models.Counter as mongoose.Model<CounterDoc> | undefined) ??
  mongoose.model<CounterDoc>('Counter', counterSchema);

export async function nextSequence(name: string, startAt = 100): Promise<number> {
  const existing = await Counter.findByIdAndUpdate(
    name,
    { $inc: { seq: 1 } },
    { returnDocument: 'after' },
  ).lean();

  if (existing) {
    return existing.seq;
  }

  try {
    const created = await Counter.create({ _id: name, seq: startAt + 1 });
    return created.seq;
  } catch (err) {
    const mongoErr = err as { code?: number };
    if (mongoErr.code === 11000) {
      const retried = await Counter.findByIdAndUpdate(
        name,
        { $inc: { seq: 1 } },
        { returnDocument: 'after' },
      ).lean();
      if (retried) {
        return retried.seq;
      }
    }
    throw err;
  }
}
