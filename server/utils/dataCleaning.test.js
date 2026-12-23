import assert from "node:assert/strict";
import test from "node:test";
import { cleanData, findWorsening, loadData } from "./dataCleaning.js";

test("cleanData drops invalid rows, maps aliases, and clamps negatives", () => {
  const raw = [
    "not-a-dict",
    null,
    { service: "   ", date: "2026-12-01", requests: 100, cost: 1.5 },
    { service: "auth-service", requests: 100, cost: 1.5 },
    { date: "2026-12-01", requests: 100, cost: 1.5 },
    {
      service_name: "  payments-api  ",
      timestamp: "2026-12-02T14:30:00Z",
      request_count: -50,
      spend: "bad-value",
    },
    {
      name: "search-engine",
      day: "2026-12-03 08:15:00",
      calls: "not-a-number",
      amount: -12.75,
    },
  ];

  const cleaned = cleanData(raw);
  assert.equal(cleaned.length, 2);

  assert.deepEqual(cleaned[0], {
    service: "payments-api",
    date: "2026-12-02",
    requests: 0,
    cost: 0,
  });

  assert.deepEqual(cleaned[1], {
    service: "search-engine",
    date: "2026-12-03",
    requests: 0,
    cost: 0,
  });
});

test("cleanData deduplicates (service, date) keeping the last occurrence", () => {
  const raw = [
    { service: "auth-service", date: "2026-12-01", requests: 100, cost: 10.0 },
    { service: "  auth-service ", date: "2026-12-01T23:59:59Z", requests: 250, cost: 22.5 },
  ];

  const cleaned = cleanData(raw);
  assert.equal(cleaned.length, 1);
  assert.deepEqual(cleaned[0], {
    service: "auth-service",
    date: "2026-12-01",
    requests: 250,
    cost: 22.5,
  });
});

test("findWorsening flags services with >20% week-over-week cost spike", () => {
  const rows = [];
  for (let day = 1; day <= 14; day += 1) {
    const date = `2026-12-${String(day).padStart(2, "0")}`;
    const cost = day <= 7 ? 100.0 : 150.0; // +50% spike
    rows.push({ service: "payments-api", date, requests: 1000, cost });
    rows.push({ service: "auth-service", date, requests: 1000, cost: 50.0 });
  }

  const insights = findWorsening(rows, 0.2);
  assert.ok(insights.some((msg) => msg.includes("payments-api: cost up 50% week-over-week")));
  assert.ok(!insights.some((msg) => msg.includes("auth-service")));
});

test("loadData loads and cleans service-usage.json", () => {
  const data = loadData();
  assert.ok(data.length > 0);
  assert.equal(data.length, 240);
});
