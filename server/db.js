import mongoose from "mongoose";

const DEFAULT_URI = "mongodb://127.0.0.1:27017/service_usage_dashboard";

export async function connectDB() {
  const uri = process.env.MONGODB_URI || DEFAULT_URI;
  mongoose.set("strictQuery", true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 3000 });
  return uri;
}
