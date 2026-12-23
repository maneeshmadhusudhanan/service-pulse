import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "./db.js";
import { UsageRecord } from "./models/UsageRecord.js";
import { loadData } from "./utils/dataCleaning.js";

export async function seedDatabase({ closeConnection = false } = {}) {
  const rows = loadData();
  if (rows.length === 0) {
    console.log("No valid records found in service-usage.json.");
    return 0;
  }

  const ops = rows.map((row) => ({
    updateOne: {
      filter: { service: row.service, date: row.date },
      update: { $set: row },
      upsert: true,
    },
  }));

  await UsageRecord.bulkWrite(ops, { ordered: false });
  console.log(`Seeded ${rows.length} cleaned usage records into MongoDB.`);

  if (closeConnection) {
    await mongoose.connection.close();
  }
  return rows.length;
}

const isMain = process.argv[1] && process.argv[1].endsWith("seed.js");
if (isMain) {
  connectDB()
    .then((uri) => {
      console.log(`Connected to MongoDB: ${uri}`);
      return seedDatabase({ closeConnection: true });
    })
    .catch((err) => {
      console.error("Seed failed:", err.message);
      process.exit(1);
    });
}
