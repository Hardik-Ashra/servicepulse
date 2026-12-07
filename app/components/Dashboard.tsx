"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  CircleDollarSign,
  Info,
  Search,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import type { Filters, UsageResponse } from "../../types/usage";
import {
  dailyUsage,
  filterUsage,
  selectedServices,
  serviceSummaries,
  summarize,
  validateFilters,
} from "../../lib/analytics/calculations";
import { buildInsights } from "../../lib/analytics/insights";
import UsageChart from "./UsageChart";
import ServiceTable from "./ServiceTable";
import DataQuality from "./DataQuality";
import { number, money, rate } from "../../lib/format";

function AppHeader() {
  return (
    <header className="app-header">
      <div className="header-inner">
        <Link href="/" className="brand">
          <span className="brand-icon">
            <Activity size={21} aria-hidden="true" />
          </span>
          ServicePulse
        </Link>
        <span className="workspace-label">
          <span className="status-dot" /> Operations workspace
        </span>
        <span className="dataset-tag">Local dataset</span>
      </div>
    </header>
  );
}

export default function DashboardLoader() {
  const [result, setResult] = useState<UsageResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function fetchUsage() {
      try {
        const response = await fetch("/api/usage", {
          signal: controller.signal,
        });
        if (!response.ok) {
          const payload = (await response.json().catch(() => null)) as {
            error?: { message?: string };
          } | null;
          throw new Error(
            payload?.error?.message ??
              `Unable to load usage data (HTTP ${response.status}).`,
          );
        }
        const payload: UsageResponse = await response.json();
        if (!controller.signal.aborted) setResult(payload);
      } catch (cause) {
        if (!controller.signal.aborted)
          setError(
            cause instanceof Error
              ? cause.message
              : "Unable to load usage data.",
          );
      }
    }
    void fetchUsage();
    return () => controller.abort();
  }, [attempt]);

  return (
    <>
      <AppHeader />
      {error ? (
        <main className="shell">
          <div className="panel state-panel" role="alert">
            <TriangleAlert size={28} />
            <h1>Unable to load dashboard</h1>
            <p>{error}</p>
            <button
              className="primary-button"
              onClick={() => {
                setError(null);
                setAttempt(attempt + 1);
              }}
            >
              Try again
            </button>
          </div>
        </main>
      ) : result ? (
        <Dashboard result={result} />
      ) : (
        <main className="shell" aria-busy="true">
          <div className="eyebrow">SERVICE ANALYTICS</div>
          <h1>Loading your overview…</h1>
          <p role="status" className="muted">
            Reading and validating the usage dataset.
          </p>
          <div className="kpi-grid">
            {[1, 2, 3].map((item) => (
              <div className="panel skeleton" key={item} />
            ))}
          </div>
        </main>
      )}
    </>
  );
}

function Dashboard({ result }: { result: UsageResponse }) {
  const dates = result.data.map((r) => r.date).sort();
  const minDate = dates[0] ?? "";
  const maxDate = dates.at(-1) ?? "";
  const initial: Filters = {
    service: "all",
    search: "",
    start: minDate,
    end: maxDate,
  };
  const [filters, setFilters] = useState<Filters>(initial);
  const allServices = [...new Set(result.data.map((r) => r.service))].sort();
  const error = validateFilters(filters);
  const filtered = filterUsage(result.data, filters);
  const services = selectedServices(result.data, filters);
  const totals = summarize(filtered);
  const daily = error
    ? []
    : dailyUsage(filtered, filters.start, filters.end, services);
  const rows = error
    ? []
    : serviceSummaries(filtered, services, filters.start, filters.end);
  const insights = error
    ? []
    : buildInsights(filtered, services, filters.start, filters.end);
  const incompleteDays = daily.filter((point) => !point.complete).length;
  const quality = result.metadata;
  function update(key: keyof Filters, value: string) {
    setFilters((previous) => ({ ...previous, [key]: value }));
  }

  return (
    <main className="shell">
      <div className="page-heading">
        <div>
          <div className="eyebrow">SERVICE ANALYTICS</div>
          <h1>Usage overview</h1>
          <p className="subtitle">
            A clear view of your services, from traffic to reliability.
          </p>
        </div>
        <div className="date-label">
          <span className="muted">DATASET PERIOD</span>
          <strong>
            {minDate || "N/A"} <span className="muted">—</span>{" "}
            {maxDate || "N/A"}
          </strong>
        </div>
      </div>

      <section aria-label="Dashboard filters" className="panel filters">
        <label className="search-field">
          <span>Find a service</span>
          <span className="input-wrap">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              placeholder="Search services…"
              value={filters.search}
              onChange={(e) => update("search", e.target.value)}
            />
          </span>
        </label>
        <label>
          <span>Service</span>
          <select
            value={filters.service}
            onChange={(e) => update("service", e.target.value)}
          >
            <option value="all">All services</option>
            {allServices.map((service) => (
              <option key={service}>{service}</option>
            ))}
          </select>
        </label>
        <label>
          <span>Start date</span>
          <input
            type="date"
            min={minDate}
            max={maxDate}
            value={filters.start}
            aria-invalid={!!error}
            aria-describedby={error ? "filter-error" : undefined}
            onChange={(e) => update("start", e.target.value)}
          />
        </label>
        <label>
          <span>End date</span>
          <input
            type="date"
            min={filters.start || minDate}
            max={maxDate}
            value={filters.end}
            aria-invalid={!!error}
            aria-describedby={error ? "filter-error" : undefined}
            onChange={(e) => update("end", e.target.value)}
          />
        </label>
        <button className="reset-button" onClick={() => setFilters(initial)}>
          Reset
        </button>
      </section>
      {error && (
        <p id="filter-error" className="filter-error" role="alert">
          {error}
        </p>
      )}
      {!error && !filtered.length && (
        <div className="notice" role="status">
          <Info size={18} /> No usage records match these filters.
        </div>
      )}
      {!error &&
        filtered.length > 0 &&
        (incompleteDays > 0 ||
          totals.missingCost > 0 ||
          totals.missingRequests > 0 ||
          totals.missingErrorPairs > 0) && (
          <div className="notice">
            <Info size={18} />
            <span>
              <strong>Read these totals with context.</strong>{" "}
              {incompleteDays > 0
                ? `${incompleteDays} day(s) have missing or ambiguous service data. `
                : ""}{" "}
              {totals.missingCost > 0
                ? `${totals.missingCost} cost value(s) excluded. `
                : ""}
              {totals.missingRequests > 0
                ? `${totals.missingRequests} request value(s) excluded. `
                : ""}
              {totals.missingErrorPairs > 0
                ? `${totals.missingErrorPairs} row(s) excluded from error-rate calculation. `
                : ""}
              Totals reflect available values and reported service attribution.{" "}
              <a href="#data-quality">View quality details</a>.
            </span>
          </div>
        )}

      <section className="kpi-grid" aria-label="Key metrics" aria-live="polite">
        <MetricCard
          title="Total requests"
          value={number(totals.requests)}
          label={
            totals.missingRequests
              ? `${totals.missingRequests} unavailable values excluded`
              : "Across the selected services and dates"
          }
          icon={<BarChart3 size={20} />}
        />
        <MetricCard
          title="Overall error rate"
          value={rate(totals.errorRate)}
          label={
            totals.missingErrorPairs
              ? `${totals.missingErrorPairs} incomplete pairs excluded`
              : "Total errors ÷ total requests"
          }
          icon={<Activity size={20} />}
        />
        <MetricCard
          title="Known cost"
          value={money(totals.cost)}
          label={
            totals.missingCost
              ? `USD · ${totals.missingCost} unavailable value(s) excluded`
              : "USD · sum of valid reported costs"
          }
          icon={<CircleDollarSign size={20} />}
        />
      </section>

      <div className="analysis-grid">
        <section className="panel chart-panel">
          <div className="section-heading">
            <div>
              <h2>Request volume</h2>
              <p>Daily traffic across your selection</p>
            </div>
            <span className="chart-legend">
              <span />
              Requests
            </span>
          </div>
          <UsageChart data={daily} />
          <p className="chart-note">
            Gaps indicate incomplete or ambiguous daily totals; missing values
            are never plotted as zero.
          </p>
        </section>
        <section className="panel insights-panel">
          <div className="section-heading">
            <div>
              <h2>
                Signals to watch <ArrowUpRight size={16} aria-hidden="true" />
              </h2>
              <p>Latest 7 days vs. preceding 7 days</p>
            </div>
          </div>
          <div className="insights-list">
            {insights.length ? (
              insights.map((insight, index) => (
                <article
                  key={`${insight.service}-${index}`}
                  className={`insight ${insight.kind}`}
                >
                  <div className="insight-label">
                    {insight.kind === "warning" ? (
                      <TriangleAlert size={14} />
                    ) : (
                      <Info size={14} />
                    )}
                    {insight.service}
                  </div>
                  <h3>{insight.title}</h3>
                  <p>{insight.detail}</p>
                </article>
              ))
            ) : (
              <div className="empty">
                <ShieldCheck size={26} />
                <p>
                  {error
                    ? "Fix the date range to view insights."
                    : services.length
                      ? "No changes exceed the configured thresholds."
                      : "No matching services."}
                </p>
              </div>
            )}
          </div>
          <p className="small-note">
            Transparent rules, not service SLOs. Comparisons require complete,
            unambiguous windows.
          </p>
        </section>
      </div>

      <ServiceTable rows={rows} insights={insights} />

      <DataQuality quality={quality} />

      <footer>
        ServicePulse <span>•</span> Source data preserved. Calculations made
        explicit.
      </footer>
    </main>
  );
}

function MetricCard({
  title,
  value,
  label,
  icon,
}: {
  title: string;
  value: string;
  label: string;
  icon: React.ReactNode;
}) {
  return (
    <article className="panel metric-card">
      <div className="metric-heading">
        <h2>{title}</h2>
        <span>{icon}</span>
      </div>
      <strong className="metric-value">{value}</strong>
      <p>{label}</p>
    </article>
  );
}
