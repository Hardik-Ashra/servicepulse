import source from "../../../data/service-usage.json";
import {
  InvalidDatasetError,
  normalizeUsage,
} from "../../../lib/data/normalize-usage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  try {
    return Response.json(normalizeUsage(source), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Unable to process usage dataset:", error);
    const malformed = error instanceof InvalidDatasetError;
    return Response.json(
      {
        error: {
          code: malformed ? "INVALID_DATASET" : "DATA_UNAVAILABLE",
          message: malformed
            ? "The usage dataset is malformed. Check the server data file."
            : "Usage data could not be processed. Please retry or contact the application maintainer.",
        },
      },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
