# Service Usage Dashboard (MERN Stack)

A lightweight morning operations dashboard built with **MongoDB**, **Express**, **React** (Vite), and **Node.js**. It cleans 30 days of service usage records, stores them in MongoDB, surfaces key cost and request metrics, supports filtering and search, and highlights services with week-over-week cost spikes.

## Prerequisites

- Node.js 18+ and npm
- MongoDB running locally (`mongodb://127.0.0.1:27017/service_usage_dashboard`) **or** a MongoDB Atlas connection string in `.env`

Copy `.env.example` to `.env` if you want to override `MONGODB_URI` or `PORT`:

```bash
cp .env.example .env
```

## Run Locally

One command to install, build the React frontend, and start the Express + MongoDB server (auto-seeds from `service-usage.json` when the collection is empty):

```bash
npm run setup && npm run run:all
```

Open `http://127.0.0.1:5000` in your browser.

> If MongoDB is not running yet, the server logs a warning and automatically serves the cleaned `service-usage.json` data in memory so you can still run and review the dashboard immediately. Set `MONGODB_URI` in `.env` (or start local MongoDB) to persist data in MongoDB.

To run the data-cleaning & insight tests (uses Node's built-in test runner):

```bash
npm test
```

To re-seed MongoDB manually from `service-usage.json`:

```bash
npm run seed
```

### Development Mode (optional)

```bash
# Terminal 1 - Express API
npm run dev:server

# Terminal 2 - React Vite dev server (proxies /api to :5000)
npm run dev:client
```

## What it does

- **Database (MongoDB + Mongoose)**: Stores cleaned usage records in the `usagerecords` collection with a unique `{ service, date }` index (`server/models/UsageRecord.js`). Auto-seeds on startup if empty.
- **API (Express)**:
  - `GET /api/usage?service=all|NAME&start=YYYY-MM-DD&end=YYYY-MM-DD&q=substring`
  - `GET /api/meta` (unique sorted services and date range)
  - `GET /api/health`
- **Frontend (React + Vite)**: Displays Total Requests, Total Cost, and Avg Cost / Request, service dropdown, From/To date filters, case-insensitive search, automatic insights box, and filtered usage table.
- **Automatic insight**: Compares each service's last 7 daily records against the prior 7 records and flags cost increases greater than 20% week-over-week.
- **Data cleaning**: Normalizes field aliases via `FIELD_MAP`, strips whitespace, standardizes dates, coerces invalid numbers, clamps negatives to `0`, and deduplicates `(service, date)` rows (keeping the last occurrence).
- **Tests**: Node built-in `node --test` suite covering invalid row handling, negative clamping, deduplication, spike detection, and loading `service-usage.json`.

## Data rough edges handled

- Non-object rows (such as `null`, strings, or arrays) are skipped.
- Rows missing `service` or `date` (including blank/whitespace-only service names) are dropped.
- Common schema aliases are mapped to canonical keys (`service_name`/`name`, `timestamp`/`day`, `request_count`/`calls`, `amount`/`spend`).
- Leading and trailing whitespace is stripped from service names.
- Mixed date formats (e.g., `YYYY-MM-DD`, `YYYY-MM-DD HH:MM:SS`, `YYYY-MM-DDTHH:MM:SSZ`) are normalized to `YYYY-MM-DD`.
- Non-numeric `requests` and `cost` values coerce safely to `0` (booleans are also treated as invalid).
- Negative `requests` and `cost` values are clamped to `0`.
- Duplicate `(service, date)` entries are deduplicated, keeping the last occurrence (and enforced by a unique MongoDB index).

## What I'd change with more time

- **Charts and sparklines**: Add trend line charts so the operations lead can visually spot spikes at a glance.
- **Data-quality audit collection**: Track counts of dropped, coerced, and deduplicated rows per ingest run in MongoDB.
- **Richer anomaly detection**: Compare weekday vs. weekday baselines, incorporate request volume alongside cost (to separate healthy traffic growth from unit-cost regressions), and allow configurable alert thresholds.
- **API integration tests & containerization**: Add MongoDB Memory Server / Supertest API tests and a `docker-compose.yml` to spin up MongoDB + app in one command.
