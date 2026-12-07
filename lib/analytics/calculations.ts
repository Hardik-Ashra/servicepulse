import type { Filters, MetricField, UsageRecord } from "../../types/usage";
import { isValidDate } from "../data/normalize-usage";

export function validateFilters(filters: Filters): string | null {
  if (!isValidDate(filters.start) || !isValidDate(filters.end))
    return "Choose valid start and end dates.";
  if (filters.end < filters.start)
    return "End date must be on or after start date.";
  return null;
}

export function filterUsage(
  records: UsageRecord[],
  filters: Filters,
): UsageRecord[] {
  if (validateFilters(filters)) return [];
  const search = filters.search.trim().toLowerCase();
  return records.filter(
    (r) =>
      (filters.service === "all" || r.service === filters.service) &&
      r.service.includes(search) &&
      r.date >= filters.start &&
      r.date <= filters.end,
  );
}

export function selectedServices(
  records: UsageRecord[],
  filters: Filters,
): string[] {
  return [...new Set(records.map((r) => r.service))]
    .sort()
    .filter(
      (service) =>
        (filters.service === "all" || filters.service === service) &&
        service.includes(filters.search.trim().toLowerCase()),
    );
}

function sumMetric(records: UsageRecord[], field: MetricField): number | null {
  const values = records
    .map((r) => r[field])
    .filter((value): value is number => value !== null);
  if (!values.length) return null;
  // Currency in this dataset is reported in cents; sum integer cents to avoid
  // exposing binary floating point accumulation artifacts.
  return field === "cost_usd"
    ? values.reduce((sum, value) => sum + Math.round(value * 100), 0) / 100
    : values.reduce((sum, value) => sum + value, 0);
}

export function summarize(records: UsageRecord[]) {
  const paired = records.filter(
    (r) => r.requests !== null && r.errors !== null,
  );
  const pairedRequests = sumMetric(paired, "requests");
  const pairedErrors = sumMetric(paired, "errors");
  const latency = records
    .map((r) => r.p95_ms)
    .filter((v): v is number => v !== null);
  return {
    requests: sumMetric(records, "requests"),
    errors: sumMetric(records, "errors"),
    cost: sumMetric(records, "cost_usd"),
    errorRate:
      pairedRequests && pairedErrors !== null
        ? (pairedErrors / pairedRequests) * 100
        : null,
    meanP95: latency.length
      ? latency.reduce((sum, value) => sum + value, 0) / latency.length
      : null,
    latencyCount: latency.length,
    missingRequests: records.filter((r) => r.requests === null).length,
    missingCost: records.filter((r) => r.cost_usd === null).length,
    missingErrorPairs: records.length - paired.length,
    hasConflict: records.some((r) => r.conflict),
  };
}

export function addDays(date: string, count: number): string {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + count);
  return result.toISOString().slice(0, 10);
}

export function datesBetween(start: string, end: string): string[] {
  if (!isValidDate(start) || !isValidDate(end) || end < start) return [];
  const days: string[] = [];
  for (let day = start; day <= end; day = addDays(day, 1)) days.push(day);
  return days;
}

export function dailyUsage(
  records: UsageRecord[],
  start: string,
  end: string,
  services: string[],
) {
  return datesBetween(start, end).map((date) => {
    const rows = records.filter((r) => r.date === date);
    const summary = summarize(rows);
    const complete =
      services.length > 0 &&
      services.every((service) => rows.some((r) => r.service === service)) &&
      !summary.missingRequests &&
      !summary.hasConflict;
    return {
      date,
      requests: complete ? summary.requests : null,
      knownRequests: summary.requests,
      complete,
    };
  });
}

export function serviceSummaries(
  records: UsageRecord[],
  services: string[],
  start: string,
  end: string,
) {
  const expectedDays = datesBetween(start, end).length;
  return services.map((service) => {
    const rows = records.filter((r) => r.service === service);
    return {
      service,
      ...summarize(rows),
      records: rows.length,
      days: new Set(rows.map((r) => r.date)).size,
      expectedDays,
    };
  });
}
