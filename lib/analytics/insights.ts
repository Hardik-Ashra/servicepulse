import type { UsageRecord } from "../../types/usage";
import { addDays, datesBetween, summarize } from "./calculations";

export interface Insight {
  service: string;
  kind: "warning" | "quality" | "info";
  title: string;
  detail: string;
}

// Uses only the already-filtered records. Never reaches outside the chosen range.
export function buildInsights(
  records: UsageRecord[],
  services: string[],
  start: string,
  end: string,
): Insight[] {
  if (!services.length) return [];
  if (datesBetween(start, end).length < 14)
    return [
      {
        service: "All services",
        kind: "info",
        title: "More history needed",
        detail:
          "Select at least 14 days to compare two complete seven-day windows.",
      },
    ];
  const recentStart = addDays(end, -6);
  const priorStart = addDays(end, -13);
  const priorEnd = addDays(end, -7);
  const insights: Insight[] = [];
  for (const service of services) {
    const relevant = records.filter(
      (r) => r.service === service && r.date >= priorStart && r.date <= end,
    );
    const recent = relevant.filter((r) => r.date >= recentStart);
    const prior = relevant.filter((r) => r.date <= priorEnd);
    if (
      relevant.some((r) => r.conflict) ||
      new Set(recent.map((r) => r.date)).size !== 7 ||
      new Set(prior.map((r) => r.date)).size !== 7
    ) {
      insights.push({
        service,
        kind: "quality",
        title: "Comparison withheld",
        detail:
          "Missing days or conflicting records prevent a reliable comparison for this service.",
      });
      continue;
    }
    const before = summarize(prior);
    const after = summarize(recent);
    const window = `${recentStart}–${end} versus ${priorStart}–${priorEnd}.`;
    if (
      before.errorRate !== null &&
      after.errorRate !== null &&
      !before.missingErrorPairs &&
      !after.missingErrorPairs &&
      after.errorRate - before.errorRate >= 0.5 &&
      (before.errorRate === 0 || after.errorRate >= before.errorRate * 1.5)
    ) {
      insights.push({
        service,
        kind: "warning",
        title: "Error rate increased",
        detail: `${before.errorRate.toFixed(2)}% → ${after.errorRate.toFixed(2)}% (+${(after.errorRate - before.errorRate).toFixed(2)} percentage points). Exceeds the 0.5-point / 50% rule. ${window}`,
      });
    }
    if (
      before.meanP95 !== null &&
      after.meanP95 !== null &&
      before.latencyCount === prior.length &&
      after.latencyCount === recent.length &&
      after.meanP95 - before.meanP95 >= 100 &&
      after.meanP95 >= before.meanP95 * 1.5
    ) {
      insights.push({
        service,
        kind: "warning",
        title: "Latency increased",
        detail: `Mean daily p95: ${Math.round(before.meanP95)} ms → ${Math.round(after.meanP95)} ms. Exceeds the 100 ms / 50% rule. ${window}`,
      });
    }
    if (
      before.missingErrorPairs ||
      after.missingErrorPairs ||
      before.latencyCount !== prior.length ||
      after.latencyCount !== recent.length
    ) {
      insights.push({
        service,
        kind: "quality",
        title: "Some comparisons unavailable",
        detail: `Error-rate and latency comparisons require complete values in both windows. ${window}`,
      });
    }
  }
  return insights;
}
