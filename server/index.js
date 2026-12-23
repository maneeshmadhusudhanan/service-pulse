import "dotenv/config";
import cors from "cors";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { connectDB } from "./db.js";
import { UsageRecord } from "./models/UsageRecord.js";
import { seedDatabase } from "./seed.js";
import { findWorsening, loadData } from "./utils/dataCleaning.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CLIENT_DIST = path.resolve(__dirname, "../client/dist");

const app = express();
app.use(cors());
app.use(express.json());

let storageMode = "mongodb";
let fallbackRows = [];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function filterRowsInMemory(rows, { service, start, end, query }) {
  const queryLower = query.toLowerCase();
  return rows.filter((row) => {
    if (service && service.toLowerCase() !== "all" && row.service !== service) {
      return false;
    }
    if (start && row.date < start) {
      return false;
    }
    if (end && row.date > end) {
      return false;
    }
    if (queryLower && !row.service.toLowerCase().includes(queryLower)) {
      return false;
    }
    return true;
  });
}

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", database: storageMode });
});

app.get("/api/meta", async (_req, res) => {
  try {
    if (storageMode === "mongodb") {
      const [services, dates] = await Promise.all([
        UsageRecord.distinct("service"),
        UsageRecord.distinct("date"),
      ]);
      services.sort();
      dates.sort();
      return res.json({ services, dates, source: storageMode });
    }

    const services = Array.from(new Set(fallbackRows.map((r) => r.service))).sort();
    const dates = Array.from(new Set(fallbackRows.map((r) => r.date))).sort();
    return res.json({ services, dates, source: storageMode });
  } catch (err) {
    return res.status(500).json({ error: "Failed to load metadata", details: err.message });
  }
});

app.get("/api/usage", async (req, res) => {
  try {
    const service = String(req.query.service ?? "all").trim();
    const start = String(req.query.start ?? "").trim();
    const end = String(req.query.end ?? "").trim();
    const query = String(req.query.q ?? "").trim();

    let rows;
    if (storageMode === "mongodb") {
      const filter = {};
      const conditions = [];

      if (service && service.toLowerCase() !== "all") {
        conditions.push({ service });
      }
      if (query) {
        conditions.push({ service: { $regex: escapeRegex(query), $options: "i" } });
      }
      if (conditions.length === 1) {
        Object.assign(filter, conditions[0]);
      } else if (conditions.length > 1) {
        filter.$and = conditions;
      }

      if (start || end) {
        filter.date = {};
        if (start) filter.date.$gte = start;
        if (end) filter.date.$lte = end;
      }

      rows = await UsageRecord.find(filter, { _id: 0, service: 1, date: 1, requests: 1, cost: 1 })
        .sort({ date: 1, service: 1 })
        .lean();
    } else {
      rows = filterRowsInMemory(fallbackRows, { service, start, end, query });
    }

    const totalRequests = rows.reduce((sum, r) => sum + r.requests, 0);
    const totalCost = rows.reduce((sum, r) => sum + r.cost, 0);
    const avgCost = totalRequests > 0 ? totalCost / totalRequests : 0;

    return res.json({
      total_requests: totalRequests,
      total_cost: Number(totalCost.toFixed(2)),
      avg_cost_per_request: Number(avgCost.toFixed(4)),
      insights: findWorsening(rows),
      rows,
    });
  } catch (err) {
    return res.status(500).json({ error: "Failed to load usage data", details: err.message });
  }
});

if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  app.get("*", (_req, res) => {
    res.sendFile(path.join(CLIENT_DIST, "index.html"));
  });
}

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  try {
    const uri = await connectDB();
    storageMode = "mongodb";
    console.log(`Connected to MongoDB: ${uri}`);

    const count = await UsageRecord.countDocuments();
    if (count === 0) {
      console.log("Database is empty — seeding from service-usage.json...");
      await seedDatabase();
    }
  } catch (err) {
    storageMode = "json-fallback";
    fallbackRows = loadData();
    console.warn(`MongoDB unavailable (${err.message}).`);
    console.warn(
      `Running in fallback mode with ${fallbackRows.length} cleaned rows from service-usage.json. ` +
        "Set MONGODB_URI in .env or start local MongoDB to use MongoDB storage."
    );
  }

  const HOST = process.env.HOST || "0.0.0.0";
  app.listen(PORT, HOST, () => {
    console.log(`Service Usage Dashboard running at http://${HOST}:${PORT} (${storageMode})`);
  });
}

start();
