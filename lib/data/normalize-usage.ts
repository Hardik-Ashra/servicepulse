import {
  metricFields,
  type QualityIssue,
  type UsageRecord,
  type UsageResponse,
} from "../../types/usage";

export function isValidDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

export function normalizeService(value: string): string {
  return value.trim().toLowerCase();
}

export class InvalidDatasetError extends Error {}

// The input is untrusted JSON. Identity failures exclude a row; metric failures
// exclude only that metric. Source rows remain traceable in quality reports.
export function normalizeUsage(input: unknown): UsageResponse {
  if (!Array.isArray(input))
    throw new InvalidDatasetError("Expected a JSON array of usage records.");
  const data: UsageRecord[] = [];
  const issues: QualityIssue[] = [];
  const seen = new Set<string>();
  let duplicateRecords = 0;
  let excludedRecords = 0;
  let invalidMetricValues = 0;
  let missingMetricValues = 0;

  input.forEach((value: unknown, index: number) => {
    const row = index + 1;
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      excludedRecords++;
      issues.push({
        row,
        code: "invalid_record",
        message: "Record must be an object.",
      });
      return;
    }
    const raw = value as Record<string, unknown>;
    if (
      !isValidDate(raw.date) ||
      typeof raw.service !== "string" ||
      !raw.service.trim() ||
      typeof raw.region !== "string" ||
      !raw.region.trim()
    ) {
      excludedRecords++;
      issues.push({
        row,
        code: "invalid_record",
        message: "Invalid date, service, or region; entire record excluded.",
      });
      return;
    }
    const service = normalizeService(raw.service);
    const region = raw.region.trim().toLowerCase();
    const context = { row, date: raw.date, service };
    // Fingerprint BEFORE invalid values become null, preventing distinct bad
    // observations from becoming false duplicates after sanitization.
    // Include extra fields too: they may be identifying dimensions in new data.
    const normalizedRaw = { ...raw, service, region };
    const fingerprint = JSON.stringify(
      Object.keys(normalizedRaw)
        .sort()
        .map((key) => [key, normalizedRaw[key as keyof typeof normalizedRaw]]),
    );
    if (seen.has(fingerprint)) {
      duplicateRecords++;
      issues.push({
        ...context,
        code: "duplicate",
        message: "Identical normalized record removed.",
      });
      return;
    }
    seen.add(fingerprint);
    if (service !== raw.service || region !== raw.region) {
      issues.push({
        ...context,
        code: "normalized",
        message: "Identifier whitespace/capitalization normalized.",
      });
    }
    const record: UsageRecord = {
      sourceRow: row,
      date: raw.date,
      service,
      region,
      requests: null,
      errors: null,
      p95_ms: null,
      cost_usd: null,
      conflict: false,
    };
    for (const field of metricFields) {
      const metric = raw[field];
      if (metric === null || metric === undefined) {
        missingMetricValues++;
        issues.push({
          ...context,
          code: "missing_metric",
          field,
          message: `${field} is unavailable; not treated as zero.`,
        });
      } else if (
        typeof metric !== "number" ||
        !Number.isFinite(metric) ||
        metric < 0 ||
        ((field === "requests" || field === "errors") &&
          !Number.isSafeInteger(metric))
      ) {
        invalidMetricValues++;
        issues.push({
          ...context,
          code: "invalid_metric",
          field,
          message: `${field} is invalid; excluded from calculations.`,
        });
      } else {
        record[field] = metric;
      }
    }
    if (
      record.requests !== null &&
      record.errors !== null &&
      record.errors > record.requests
    ) {
      record.errors = null;
      invalidMetricValues++;
      issues.push({
        ...context,
        code: "invalid_metric",
        field: "errors",
        message: "Errors exceed requests; errors excluded.",
      });
    }
    data.push(record);
  });

  const groups = new Map<string, UsageRecord[]>();
  for (const record of data) {
    const key = JSON.stringify([record.date, record.service, record.region]);
    groups.set(key, [...(groups.get(key) ?? []), record]);
  }
  let conflictingGroups = 0;
  for (const records of groups.values()) {
    if (records.length < 2) continue;
    conflictingGroups++;
    for (const record of records) {
      record.conflict = true;
      issues.push({
        row: record.sourceRow,
        date: record.date,
        service: record.service,
        code: "conflict",
        message:
          "Different records share date/service/region. Retained as reported; service totals may be misattributed.",
      });
    }
  }
  const affected = new Set(
    issues
      .filter(
        (issue) => issue.code !== "normalized" && issue.code !== "duplicate",
      )
      .map((issue) => issue.row),
  );
  const affectedRecords = data.filter((record) =>
    affected.has(record.sourceRow),
  ).length;
  return {
    data: data.sort(
      (a, b) =>
        a.date.localeCompare(b.date) || a.service.localeCompare(b.service),
    ),
    metadata: {
      totalRecords: input.length,
      retainedRecords: data.length,
      fullyValidRecords: data.length - affectedRecords,
      duplicateRecords,
      excludedRecords,
      invalidMetricValues,
      missingMetricValues,
      conflictingGroups,
      affectedRecords,
      issues,
    },
  };
}
