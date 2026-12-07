import { describe, expect, it } from "vitest";
import source from "../data/service-usage.json";
import { isValidDate, normalizeUsage } from "../lib/data/normalize-usage";
import {
  dailyUsage,
  filterUsage,
  selectedServices,
  serviceSummaries,
  summarize,
  validateFilters,
} from "../lib/analytics/calculations";
import { buildInsights } from "../lib/analytics/insights";

const base = {
  date: "2026-10-01",
  service: "auth-api",
  region: "ap-south-1",
  requests: 1000,
  errors: 10,
  p95_ms: 100,
  cost_usd: 1.23,
};
const filters = {
  service: "all",
  search: "",
  start: "2026-10-01",
  end: "2026-10-30",
};

describe("validation and safe deduplication", () => {
  it("normalizes identities without mutating the source", () => {
    const raw = { ...base, service: " Auth-API " };
    const result = normalizeUsage([raw]);
    expect(result.data[0].service).toBe("auth-api");
    expect(raw.service).toBe(" Auth-API ");
  });
  it("removes identical normalized observations, retaining differing same-key records", () => {
    const result = normalizeUsage([
      base,
      { ...base, service: "AUTH-API" },
      { ...base, requests: 2000 },
    ]);
    expect(result.metadata.duplicateRecords).toBe(1);
    expect(result.metadata.conflictingGroups).toBe(1);
    expect(result.data).toHaveLength(2);
    expect(result.data.every((r) => r.conflict)).toBe(true);
    expect(summarize(result.data).requests).toBe(3000);
  });
  it("does not collapse distinct invalid observations or unknown dimensions", () => {
    const result = normalizeUsage([
      { ...base, cost_usd: -1 },
      { ...base, cost_usd: -2 },
      { ...base, host: "a" },
      { ...base, host: "b" },
    ]);
    expect(result.data).toHaveLength(4);
    expect(result.metadata.duplicateRecords).toBe(0);
  });
  it.each([-1, NaN, Infinity, "100", true, 1.5, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid request counts: %s",
    (requests) => {
      const result = normalizeUsage([{ ...base, requests }]);
      expect(result.data[0].requests).toBeNull();
      expect(result.metadata.invalidMetricValues).toBe(1);
      expect(summarize(result.data).errorRate).toBeNull();
    },
  );
  it("preserves useful fields when cost is invalid", () => {
    const result = normalizeUsage([{ ...base, cost_usd: -130.28 }]);
    expect(result.metadata.excludedRecords).toBe(0);
    expect(summarize(result.data)).toMatchObject({
      requests: 1000,
      cost: null,
      missingCost: 1,
    });
  });
  it("keeps missing latency unavailable, not zero", () => {
    const result = normalizeUsage([
      { ...base, p95_ms: null },
      { ...base, date: "2026-10-02", p95_ms: 200 },
    ]);
    expect(result.data[0].p95_ms).toBeNull();
    expect(summarize(result.data).meanP95).toBe(200);
    expect(summarize([result.data[0]]).meanP95).toBeNull();
  });
  it("rejects invalid identities and malformed dates", () => {
    const result = normalizeUsage([
      null,
      1,
      { ...base, date: "2026-02-30" },
      { ...base, service: " " },
      { ...base, region: null },
    ]);
    expect(result.metadata.excludedRecords).toBe(5);
    expect(result.data).toEqual([]);
    expect(isValidDate("2024-02-29")).toBe(true);
    expect(isValidDate("2026-1-01")).toBe(false);
    expect(() => normalizeUsage({ data: [] })).toThrow("Expected a JSON array");
  });
  it("rejects errors exceeding requests but retains valid requests", () => {
    const result = normalizeUsage([{ ...base, requests: 10, errors: 11 }]);
    expect(result.data[0]).toMatchObject({ requests: 10, errors: null });
    expect(summarize(result.data).errorRate).toBeNull();
  });
});

describe("business calculations", () => {
  it("weights error rate using paired totals rather than averaging percentages", () => {
    const data = normalizeUsage([
      base,
      { ...base, date: "2026-10-02", requests: 100, errors: 50 },
    ]).data;
    expect(summarize(data).requests).toBe(1100);
    expect(summarize(data).errorRate).toBeCloseTo((60 / 1100) * 100);
  });
  it("does not include unpaired requests in the error-rate denominator", () => {
    const data = normalizeUsage([
      base,
      { ...base, date: "2026-10-02", requests: 10000, errors: null },
    ]).data;
    expect(summarize(data)).toMatchObject({
      requests: 11000,
      errorRate: 1,
      missingErrorPairs: 1,
    });
  });
  it("handles empty, zero and all-unavailable values distinctly", () => {
    expect(summarize([])).toMatchObject({
      requests: null,
      errorRate: null,
      cost: null,
      meanP95: null,
    });
    const data = normalizeUsage([
      { ...base, requests: 0, errors: 0, cost_usd: 0, p95_ms: 0 },
    ]).data;
    expect(summarize(data)).toMatchObject({
      requests: 0,
      errorRate: null,
      cost: 0,
      meanP95: 0,
    });
  });
  it("sums currency in cents", () => {
    expect(
      summarize(
        normalizeUsage([
          { ...base, cost_usd: 0.1 },
          { ...base, date: "2026-10-02", cost_usd: 0.2 },
        ]).data,
      ).cost,
    ).toBe(0.3);
  });
});

describe("consistent filtering and coverage", () => {
  const data = normalizeUsage([
    base,
    { ...base, date: "2026-10-02" },
    { ...base, service: "search" },
  ]).data;
  it("combines service, trimmed case-insensitive search and inclusive dates", () => {
    const selection = {
      ...filters,
      service: "auth-api",
      search: " AUTH ",
      start: "2026-10-02",
      end: "2026-10-02",
    };
    const filtered = filterUsage(data, selection);
    expect(filtered).toHaveLength(1);
    expect(selectedServices(data, selection)).toEqual(["auth-api"]);
    expect(summarize(filtered).requests).toBe(1000);
    expect(
      dailyUsage(filtered, selection.start, selection.end, ["auth-api"])[0]
        .requests,
    ).toBe(1000);
    expect(
      serviceSummaries(
        filtered,
        ["auth-api"],
        selection.start,
        selection.end,
      )[0].requests,
    ).toBe(1000);
    expect(filterUsage(data, { ...selection, search: "search" })).toEqual([]);
  });
  it("rejects reversed or invalid date ranges", () => {
    expect(validateFilters({ ...filters, start: "2026-11-01" })).toContain(
      "End date",
    );
    expect(filterUsage(data, { ...filters, start: "" })).toEqual([]);
  });
  it("does not draw missing service-days as zero or a complete partial sum", () => {
    const daily = dailyUsage(data, "2026-10-01", "2026-10-03", [
      "auth-api",
      "search",
    ]);
    expect(daily.map((r) => r.requests)).toEqual([2000, null, null]);
    expect(daily[1].knownRequests).toBe(1000);
  });
  it("retains genuine zeros in the chart", () => {
    const zero = normalizeUsage([{ ...base, requests: 0, errors: 0 }]).data;
    expect(
      dailyUsage(zero, base.date, base.date, [base.service])[0].requests,
    ).toBe(0);
  });
});

describe("real dataset reconciliation and signals", () => {
  const result = normalizeUsage(source);
  it("accounts for every source row and all known anomalies", () => {
    expect(result.metadata).toMatchObject({
      totalRecords: 241,
      retainedRecords: 240,
      fullyValidRecords: 235,
      duplicateRecords: 1,
      excludedRecords: 0,
      invalidMetricValues: 1,
      missingMetricValues: 2,
      conflictingGroups: 1,
      affectedRecords: 5,
    });
    expect(result.metadata.totalRecords).toBe(
      result.metadata.retainedRecords +
        result.metadata.duplicateRecords +
        result.metadata.excludedRecords,
    );
    expect(summarize(result.data)).toMatchObject({
      requests: 44817354,
      errors: 168255,
      cost: 16860.28,
    });
    expect(summarize(result.data).errorRate).toBeCloseTo(0.37542378);
  });
  it("detects search degradation and withholds compromised comparisons", () => {
    const insights = buildInsights(
      result.data,
      selectedServices(result.data, filters),
      filters.start,
      filters.end,
    );
    expect(
      insights.filter((i) => i.service === "search" && i.kind === "warning"),
    ).toHaveLength(2);
    for (const service of ["payments-api", "web-gateway"]) {
      expect(
        insights.some(
          (i) => i.service === service && i.title === "Comparison withheld",
        ),
      ).toBe(true);
      expect(
        insights.some((i) => i.service === service && i.kind === "warning"),
      ).toBe(false);
    }
  });
  it("respects filtered services and requires 14 selected calendar days", () => {
    const selection = { ...filters, service: "auth-api" };
    expect(
      buildInsights(
        filterUsage(result.data, selection),
        ["auth-api"],
        selection.start,
        selection.end,
      ),
    ).toEqual([]);
    expect(
      buildInsights(result.data, ["search"], "2026-10-24", "2026-10-30")[0]
        .title,
    ).toBe("More history needed");
  });
  it("requires full metric coverage for latency comparison", () => {
    const records = Array.from({ length: 14 }, (_, index) => ({
      ...base,
      date: `2026-10-${String(index + 1).padStart(2, "0")}`,
      p95_ms: index === 0 ? null : index < 7 ? 100 : 1000,
    }));
    const insights = buildInsights(
      normalizeUsage(records).data,
      [base.service],
      "2026-10-01",
      "2026-10-14",
    );
    expect(insights.some((i) => i.title === "Latency increased")).toBe(false);
    expect(insights.some((i) => i.kind === "quality")).toBe(true);
  });
});
