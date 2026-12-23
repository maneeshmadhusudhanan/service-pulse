import { useEffect, useMemo, useState } from "react";

const intFmt = new Intl.NumberFormat("en-US");
const usdFmt = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const unitCostFmt = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 4,
  maximumFractionDigits: 4,
});

function ActivityIcon() {
  return (
    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 12h4l3-8 4 16 3-8h4" />
    </svg>
  );
}

function DollarIcon() {
  return (
    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 3v18m4.5-14.25c0-1.243-2.015-2.25-4.5-2.25s-4.5 1.007-4.5 2.25 2.015 2.25 4.5 2.25 4.5 1.007 4.5 2.25-2.015 2.25-4.5 2.25-4.5-1.007-4.5-2.25"
      />
    </svg>
  );
}

function GaugeIcon() {
  return (
    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 6v6l4 2m6-2a10 10 0 11-20 0 10 10 0 0120 0z"
      />
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 9v3.75m0 3.75h.008v.008H12v-.008zm8.303-1.093l-7.243-12.54a1.25 1.25 0 00-2.12 0L3.697 15.415A1.25 1.25 0 004.757 17.25h14.486a1.25 1.25 0 001.06-1.835z"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg className="h-4 w-4 text-slate-400" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M21 21l-4.35-4.35m1.35-5.65a7 7 0 11-14 0 7 7 0 0114 0z"
      />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M7.5 12l4.5 4.5m0 0l4.5-4.5M12 16.5V3"
      />
    </svg>
  );
}

export default function App() {
  const [services, setServices] = useState([]);
  const [allDates, setAllDates] = useState([]);
  const [dataSource, setDataSource] = useState("");

  const [service, setService] = useState("all");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("date");
  const [sortDir, setSortDir] = useState("desc");

  const [usage, setUsage] = useState({
    total_requests: 0,
    total_cost: 0,
    avg_cost_per_request: 0,
    insights: ["Loading insights..."],
    rows: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/meta")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((meta) => {
        setServices(meta.services || []);
        setAllDates(meta.dates || []);
        setDataSource(meta.source || "");
        if (meta.dates?.length) {
          setStart(meta.dates[0]);
          setEnd(meta.dates[meta.dates.length - 1]);
        }
      })
      .catch((err) => {
        setError(`Failed to load metadata: ${err.message}`);
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      service,
      start,
      end,
      q: search,
    });

    setLoading(true);
    setError("");

    fetch(`/api/usage?${params.toString()}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        setUsage(data);
        setLoading(false);
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          setError(`Failed to load usage data: ${err.message}`);
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [service, start, end, search]);

  const rows = usage.rows || [];

  const insights = usage.insights || [];
  const spikeAlerts = useMemo(
    () =>
      insights.filter(
        (msg) =>
          !msg.toLowerCase().includes("no significant") &&
          !msg.toLowerCase().includes("loading")
      ),
    [insights]
  );

  const serviceBreakdown = useMemo(() => {
    const map = new Map();
    for (const row of rows) {
      const prev = map.get(row.service) || { service: row.service, cost: 0, requests: 0 };
      prev.cost += row.cost;
      prev.requests += row.requests;
      map.set(row.service, prev);
    }
    const list = Array.from(map.values()).sort((a, b) => b.cost - a.cost);
    const maxCost = list[0]?.cost || 1;
    const totalCost = list.reduce((sum, item) => sum + item.cost, 0) || 1;
    return list.map((item) => ({
      ...item,
      pctOfMax: Math.max((item.cost / maxCost) * 100, 3),
      sharePct: (item.cost / totalCost) * 100,
    }));
  }, [rows]);

  const sortedRows = useMemo(() => {
    const copy = rows.slice();
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortBy === "service" || sortBy === "date") {
        cmp = a[sortBy].localeCompare(b[sortBy]);
      } else {
        cmp = a[sortBy] - b[sortBy];
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return copy;
  }, [rows, sortBy, sortDir]);

  const spikedServices = useMemo(() => {
    const names = new Set();
    for (const alert of spikeAlerts) {
      const svc = alert.split(":")[0]?.trim();
      if (svc) names.add(svc);
    }
    return names;
  }, [spikeAlerts]);

  function handleSort(column) {
    if (sortBy === column) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(column);
      setSortDir(column === "service" ? "asc" : "desc");
    }
  }

  function applyQuickRange(days) {
    if (!allDates.length) return;
    const latest = allDates[allDates.length - 1];
    const startIdx = Math.max(allDates.length - days, 0);
    setStart(allDates[startIdx]);
    setEnd(latest);
  }

  function resetFilters() {
    setService("all");
    setSearch("");
    if (allDates.length) {
      setStart(allDates[0]);
      setEnd(allDates[allDates.length - 1]);
    }
  }

  function exportCsv() {
    const header = "service,date,requests,cost";
    const lines = sortedRows.map((r) => `${r.service},${r.date},${r.requests},${r.cost}`);
    const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `service-usage-${service}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const hasActiveFilters =
    service !== "all" ||
    search.trim() !== "" ||
    (allDates.length > 0 && (start !== allDates[0] || end !== allDates[allDates.length - 1]));

  const sortArrow = (col) => {
    if (sortBy !== col) return <span className="ml-1 text-slate-300 transition-colors">↕</span>;
    return <span className="ml-1 text-indigo-600">{sortDir === "asc" ? "↑" : "↓"}</span>;
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-100/80 via-slate-50 to-slate-50">
      {/* Top navigation bar */}
      <header className="animate-fade-in sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 cursor-default items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm transition-all duration-300 hover:rotate-3 hover:scale-105 hover:shadow-md hover:shadow-indigo-200">
              <ActivityIcon />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                Service Usage Dashboard
              </h1>
              <p className="text-xs text-slate-500 sm:text-sm">
                Morning operations overview · Requests, spend &amp; anomaly detection
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {dataSource && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset transition-all duration-200 hover:scale-105 ${
                  dataSource === "mongodb"
                    ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                    : "bg-amber-50 text-amber-800 ring-amber-200"
                }`}
              >
                <span className="relative flex h-2 w-2">
                  <span
                    className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${
                      dataSource === "mongodb" ? "bg-emerald-400" : "bg-amber-400"
                    }`}
                  />
                  <span
                    className={`relative inline-flex h-2 w-2 rounded-full ${
                      dataSource === "mongodb" ? "bg-emerald-500" : "bg-amber-500"
                    }`}
                  />
                </span>
                {dataSource === "mongodb" ? "MongoDB Connected" : "Local JSON Fallback"}
              </span>
            )}
            <button
              type="button"
              onClick={exportCsv}
              disabled={sortedRows.length === 0}
              className="group inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:bg-indigo-50/40 hover:text-indigo-700 hover:shadow active:translate-y-0 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="transition-transform duration-200 group-hover:translate-y-0.5">
                <DownloadIcon />
              </span>
              Export CSV
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Filters toolbar */}
        <section
          aria-label="Filters"
          className="animate-fade-in-up rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-shadow duration-300 hover:shadow-md sm:p-5"
          style={{ animationDelay: "40ms" }}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                htmlFor="service"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500"
              >
                Service
              </label>
              <select
                id="service"
                value={service}
                onChange={(e) => setService(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-sm text-slate-800 outline-none transition-all duration-200 hover:border-slate-300 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              >
                <option value="all">All services ({services.length})</option>
                {services.map((svc) => (
                  <option key={svc} value={svc}>
                    {svc}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="start"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500"
              >
                From Date
              </label>
              <input
                type="date"
                id="start"
                value={start}
                onChange={(e) => setStart(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-sm text-slate-800 outline-none transition-all duration-200 hover:border-slate-300 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div>
              <label
                htmlFor="end"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500"
              >
                To Date
              </label>
              <input
                type="date"
                id="end"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-sm text-slate-800 outline-none transition-all duration-200 hover:border-slate-300 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div>
              <label
                htmlFor="search"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500"
              >
                Search Service
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center">
                  <SearchIcon />
                </span>
                <input
                  type="text"
                  id="search"
                  placeholder="e.g. payments, auth..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/60 py-2 pl-9 pr-8 text-sm text-slate-800 outline-none transition-all duration-200 hover:border-slate-300 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                    className="absolute inset-y-0 right-2.5 flex items-center text-slate-400 transition-transform duration-150 hover:scale-125 hover:text-slate-700"
                  >
                    ×
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-medium text-slate-400">Quick range:</span>
              {[7, 14, 30].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => applyQuickRange(d)}
                  className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 transition-all duration-200 hover:-translate-y-0.5 hover:bg-indigo-100 hover:text-indigo-700 hover:shadow-sm active:translate-y-0 active:scale-95"
                >
                  Last {d}d
                </button>
              ))}
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-indigo-600 transition-all duration-200 hover:scale-105 hover:text-indigo-800 active:scale-95"
              >
                Reset all filters
              </button>
            )}
          </div>
        </section>

        {error && (
          <div className="animate-fade-in rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        {/* KPI Cards */}
        <section aria-label="Key metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div
            className="animate-fade-in-up group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-100/60"
            style={{ animationDelay: "80ms" }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Requests
              </span>
              <span className="rounded-lg bg-indigo-50 p-2 text-indigo-600 transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110">
                <ActivityIcon />
              </span>
            </div>
            <div className="mt-3 text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-3xl">
              {intFmt.format(usage.total_requests || 0)}
            </div>
            <p className="mt-1 text-xs text-slate-500">Across {rows.length} daily records</p>
          </div>

          <div
            className="animate-fade-in-up group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-emerald-200 hover:shadow-lg hover:shadow-emerald-100/60"
            style={{ animationDelay: "140ms" }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Cost
              </span>
              <span className="rounded-lg bg-emerald-50 p-2 text-emerald-600 transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110">
                <DollarIcon />
              </span>
            </div>
            <div className="mt-3 text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-3xl">
              {usdFmt.format(usage.total_cost || 0)}
            </div>
            <p className="mt-1 text-xs text-slate-500">Cumulative spend in range</p>
          </div>

          <div
            className="animate-fade-in-up group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-sky-200 hover:shadow-lg hover:shadow-sky-100/60"
            style={{ animationDelay: "200ms" }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Avg Cost / Request
              </span>
              <span className="rounded-lg bg-sky-50 p-2 text-sky-600 transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110">
                <GaugeIcon />
              </span>
            </div>
            <div className="mt-3 text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-3xl">
              {unitCostFmt.format(usage.avg_cost_per_request || 0)}
            </div>
            <p className="mt-1 text-xs text-slate-500">Unit efficiency metric</p>
          </div>

          <div
            className={`animate-fade-in-up group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg ${
              spikeAlerts.length > 0
                ? "hover:border-amber-200 hover:shadow-amber-100/60"
                : "hover:border-emerald-200 hover:shadow-emerald-100/60"
            }`}
            style={{ animationDelay: "260ms" }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Cost Alerts
              </span>
              <span
                className={`rounded-lg p-2 transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110 ${
                  spikeAlerts.length > 0
                    ? "bg-amber-50 text-amber-600"
                    : "bg-emerald-50 text-emerald-600"
                }`}
              >
                {spikeAlerts.length > 0 ? <AlertIcon /> : <CheckIcon />}
              </span>
            </div>
            <div className="mt-3 text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-3xl">
              {spikeAlerts.length}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {spikeAlerts.length > 0 ? "Services up >20% WoW" : "All services within baseline"}
            </p>
          </div>
        </section>

        {/* Automatic Insights Panel */}
        <section
          aria-label="Automatic insights"
          style={{ animationDelay: "300ms" }}
          className={`animate-fade-in-up rounded-2xl border p-4 shadow-sm transition-shadow duration-300 hover:shadow-md sm:p-5 ${
            spikeAlerts.length > 0
              ? "border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50/60"
              : "border-emerald-200 bg-emerald-50/60"
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                spikeAlerts.length > 0
                  ? "bg-amber-100 text-amber-700"
                  : "bg-emerald-100 text-emerald-700"
              }`}
            >
              {spikeAlerts.length > 0 ? <AlertIcon /> : <CheckIcon />}
            </div>
            <div className="min-w-0 flex-1">
              <h2
                className={`text-sm font-bold ${
                  spikeAlerts.length > 0 ? "text-amber-900" : "text-emerald-900"
                }`}
              >
                Automatic Insights
              </h2>
              {spikeAlerts.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {spikeAlerts.map((msg, idx) => {
                    const svcName = msg.split(":")[0]?.trim();
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => svcName && setService(svcName)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-white/90 px-3 py-1.5 text-xs font-semibold text-amber-900 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-400 hover:bg-white hover:shadow-md active:translate-y-0 active:scale-95"
                      >
                        <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" />
                        {msg}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-1 text-sm text-emerald-800">
                  {insights[0] || "No significant week-over-week cost spikes detected."}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Breakdown Chart + Table Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Spend by Service visual breakdown */}
          <section
            aria-label="Spend by service"
            style={{ animationDelay: "340ms" }}
            className="animate-fade-in-up rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-shadow duration-300 hover:shadow-md lg:col-span-4"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Spend by Service</h2>
              <span className="text-xs text-slate-400">Click to filter</span>
            </div>

            {serviceBreakdown.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-400">No spend data to display.</p>
            ) : (
              <div className="space-y-3.5">
                {serviceBreakdown.map((item, idx) => {
                  const isSpiking = spikedServices.has(item.service);
                  const isSelected = service === item.service;
                  return (
                    <button
                      key={item.service}
                      type="button"
                      onClick={() => setService(isSelected ? "all" : item.service)}
                      className={`group block w-full rounded-xl p-2 text-left transition-all duration-200 hover:translate-x-1 active:scale-[0.99] ${
                        isSelected
                          ? "bg-indigo-50 ring-1 ring-indigo-200"
                          : "hover:bg-slate-50 hover:shadow-sm"
                      }`}
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-semibold text-slate-800 transition-colors group-hover:text-indigo-700">
                          {item.service}
                          {isSpiking && (
                            <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                              Spike
                            </span>
                          )}
                        </span>
                        <span className="shrink-0 font-semibold text-slate-700 tabular-nums">
                          {usdFmt.format(item.cost)}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`animate-grow-bar h-full rounded-full transition-all duration-300 group-hover:brightness-110 ${
                            isSpiking
                              ? "bg-gradient-to-r from-amber-500 to-orange-500"
                              : "bg-gradient-to-r from-indigo-500 to-violet-500"
                          }`}
                          style={{
                            width: `${item.pctOfMax}%`,
                            animationDelay: `${idx * 45}ms`,
                          }}
                        />
                      </div>
                      <div className="mt-1 flex justify-between text-[11px] text-slate-400 tabular-nums">
                        <span>{intFmt.format(item.requests)} reqs</span>
                        <span>{item.sharePct.toFixed(1)}% of total</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Daily Usage Table */}
          <section
            aria-label="Usage table"
            style={{ animationDelay: "380ms" }}
            className="animate-fade-in-up flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition-shadow duration-300 hover:shadow-md lg:col-span-8"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-sm font-bold text-slate-900">Daily Usage Records</h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 tabular-nums">
                {loading ? "Loading..." : `${sortedRows.length} row${sortedRows.length === 1 ? "" : "s"}`}
              </span>
            </div>

            <div className="max-h-[520px] overflow-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="sticky top-0 z-10 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th
                      className="cursor-pointer select-none px-5 py-3 transition-colors hover:bg-slate-100 hover:text-slate-900"
                      onClick={() => handleSort("service")}
                    >
                      Service{sortArrow("service")}
                    </th>
                    <th
                      className="cursor-pointer select-none px-4 py-3 transition-colors hover:bg-slate-100 hover:text-slate-900"
                      onClick={() => handleSort("date")}
                    >
                      Date{sortArrow("date")}
                    </th>
                    <th
                      className="cursor-pointer select-none px-4 py-3 text-right transition-colors hover:bg-slate-100 hover:text-slate-900"
                      onClick={() => handleSort("requests")}
                    >
                      Requests{sortArrow("requests")}
                    </th>
                    <th
                      className="cursor-pointer select-none px-5 py-3 text-right transition-colors hover:bg-slate-100 hover:text-slate-900"
                      onClick={() => handleSort("cost")}
                    >
                      Cost{sortArrow("cost")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    Array.from({ length: 6 }).map((_, i) => (
                      <tr key={i} className="animate-pulse">
                        <td className="px-5 py-3">
                          <div className="h-4 w-28 rounded bg-slate-200" />
                        </td>
                        <td className="px-4 py-3">
                          <div className="h-4 w-24 rounded bg-slate-200" />
                        </td>
                        <td className="px-4 py-3">
                          <div className="ml-auto h-4 w-16 rounded bg-slate-200" />
                        </td>
                        <td className="px-5 py-3">
                          <div className="ml-auto h-4 w-14 rounded bg-slate-200" />
                        </td>
                      </tr>
                    ))
                  ) : sortedRows.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="px-5 py-12 text-center text-sm text-slate-400">
                        No matching records found. Try adjusting your filters.
                      </td>
                    </tr>
                  ) : (
                    sortedRows.map((row) => {
                      const isSpiking = spikedServices.has(row.service);
                      return (
                        <tr
                          key={`${row.service}-${row.date}`}
                          className="group border-l-2 border-l-transparent transition-all duration-150 hover:border-l-indigo-500 hover:bg-indigo-50/50"
                        >
                          <td className="px-5 py-3 font-medium text-slate-900 transition-transform duration-150 group-hover:translate-x-0.5">
                            <span className="inline-flex items-center gap-2">
                              <span
                                className={`h-2 w-2 rounded-full transition-transform duration-200 group-hover:scale-125 ${
                                  isSpiking ? "bg-amber-500" : "bg-indigo-400"
                                }`}
                              />
                              {row.service}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-slate-600 tabular-nums">{row.date}</td>
                          <td className="px-4 py-3 text-right text-slate-700 tabular-nums">
                            {intFmt.format(row.requests)}
                          </td>
                          <td className="px-5 py-3 text-right font-semibold text-slate-900 tabular-nums">
                            {usdFmt.format(row.cost)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
