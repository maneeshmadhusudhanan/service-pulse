import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const DEFAULT_DATA_FILE = path.resolve(__dirname, "../../service-usage.json");

export const FIELD_MAP = {
  service: "service",
  service_name: "service",
  name: "service",
  date: "date",
  timestamp: "date",
  day: "date",
  requests: "requests",
  request_count: "requests",
  calls: "requests",
  cost: "cost",
  amount: "cost",
  spend: "cost",
};

function normalizeRecord(record) {
  const normalized = {};
  for (const [key, value] of Object.entries(record)) {
    const canonical = FIELD_MAP[key.trim().toLowerCase()];
    if (canonical && !(canonical in normalized)) {
      normalized[canonical] = value;
    }
  }
  return normalized;
}

function toNonNegativeInt(value) {
  if (typeof value === "boolean" || value === null || value === undefined) {
    return 0;
  }
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return 0;
  }
  return Math.max(Math.trunc(num), 0);
}

function toNonNegativeFloat(value) {
  if (typeof value === "boolean" || value === null || value === undefined) {
    return 0.0;
  }
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return 0.0;
  }
  return Math.max(num, 0.0);
}

/**
 * Clean raw service usage records and deduplicate by (service, date),
 * keeping the last occurrence.
 */
export function cleanData(records) {
  if (!Array.isArray(records)) {
    return [];
  }

  const deduped = new Map();

  for (const raw of records) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      continue;
    }

    const row = normalizeRecord(raw);
    const rawService = row.service;
    const rawDate = row.date;

    if (rawService === null || rawService === undefined || rawDate === null || rawDate === undefined) {
      continue;
    }

    const service = String(rawService).trim();
    const date = String(rawDate).trim().slice(0, 10);

    if (!service || date.length < 10) {
      continue;
    }

    const requests = toNonNegativeInt(row.requests);
    const cost = Number(toNonNegativeFloat(row.cost).toFixed(4));

    deduped.set(`${service}\0${date}`, { service, date, requests, cost });
  }

  return Array.from(deduped.values()).sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.service.localeCompare(b.service);
  });
}

/**
 * Load and clean records from service-usage.json.
 */
export function loadData(filePath = DEFAULT_DATA_FILE) {
  const raw = fs.readFileSync(filePath, "utf-8");
  const parsed = JSON.parse(raw);
  return cleanData(parsed);
}

/**
 * Flag services whose cost rose by more than threshold week-over-week
 * (last 7 daily records vs prior 7 daily records).
 */
export function findWorsening(rows, threshold = 0.2) {
  const grouped = new Map();

  for (const row of rows) {
    if (!grouped.has(row.service)) {
      grouped.set(row.service, []);
    }
    grouped.get(row.service).push(row);
  }

  const alerts = [];
  const services = Array.from(grouped.keys()).sort();

  for (const service of services) {
    const records = grouped.get(service).slice().sort((a, b) => a.date.localeCompare(b.date));
    if (records.length < 14) {
      continue;
    }

    const prior = records.slice(-14, -7).reduce((sum, r) => sum + r.cost, 0);
    const last = records.slice(-7).reduce((sum, r) => sum + r.cost, 0);

    if (prior > 0 && last > prior * (1 + threshold)) {
      const pct = Math.round(((last - prior) / prior) * 100);
      alerts.push(`${service}: cost up ${pct}% week-over-week`);
    }
  }

  if (alerts.length === 0) {
    return ["No significant week-over-week cost spikes detected."];
  }
  return alerts;
}
