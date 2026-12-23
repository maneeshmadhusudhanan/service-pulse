import mongoose from "mongoose";

const usageRecordSchema = new mongoose.Schema(
  {
    service: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    date: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    requests: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    cost: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Prevent duplicate (service, date) entries in MongoDB
usageRecordSchema.index({ service: 1, date: 1 }, { unique: true });

export const UsageRecord =
  mongoose.models.UsageRecord || mongoose.model("UsageRecord", usageRecordSchema);
