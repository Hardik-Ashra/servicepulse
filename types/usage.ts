export const metricFields = [
  "requests",
  "errors",
  "p95_ms",
  "cost_usd",
] as const;
export type MetricField = (typeof metricFields)[number];

export interface UsageRecord {
  sourceRow: number;
  date: string;
  service: string;
  region: string;
  requests: number | null;
  errors: number | null;
  p95_ms: number | null;
  cost_usd: number | null;
  conflict: boolean;
}

export interface QualityIssue {
  row: number;
  date?: string;
  service?: string;
  code:
    | "invalid_record"
    | "invalid_metric"
    | "missing_metric"
    | "duplicate"
    | "conflict"
    | "normalized";
  field?: string;
  message: string;
}

export interface UsageResponse {
  data: UsageRecord[];
  metadata: {
    totalRecords: number;
    retainedRecords: number;
    fullyValidRecords: number;
    duplicateRecords: number;
    excludedRecords: number;
    invalidMetricValues: number;
    missingMetricValues: number;
    conflictingGroups: number;
    affectedRecords: number;
    issues: QualityIssue[];
  };
}

export interface Filters {
  service: string;
  search: string;
  start: string;
  end: string;
}
