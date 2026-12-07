import { afterEach, describe, expect, it, vi } from "vitest";
import source from "../data/service-usage.json";
import {
  InvalidDatasetError,
  normalizeUsage,
} from "../lib/data/normalize-usage";
import { GET } from "../app/api/usage/route";

vi.mock("../lib/data/normalize-usage", { spy: true });

describe("GET /api/usage", () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it("normalizes the bundled dataset and preserves the response contract", async () => {
    const response = GET();
    expect(normalizeUsage).toHaveBeenCalledWith(source);
    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload.data).toHaveLength(240);
    expect(payload.metadata).toMatchObject({
      totalRecords: 241,
      duplicateRecords: 1,
      invalidMetricValues: 1,
      missingMetricValues: 2,
      conflictingGroups: 1,
    });
    expect(payload.metadata.issues).toHaveLength(7);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it.each([
    [new InvalidDatasetError("invalid shape private path"), "INVALID_DATASET"],
    [new Error("unexpected failure private path"), "DATA_UNAVAILABLE"],
  ])(
    "returns meaningful errors without exposing internals",
    async (error, code) => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      vi.mocked(normalizeUsage).mockImplementationOnce(() => {
        throw error;
      });
      const response = GET();
      expect(response.status).toBe(500);
      const payload = await response.json();
      expect(payload.error.code).toBe(code);
      expect(payload.error.message).toBeTruthy();
      expect(JSON.stringify(payload)).not.toContain("private path");
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(console.error).toHaveBeenCalled();
    },
  );
});
