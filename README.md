# ServicePulse

A full-stack dashboard for reviewing service traffic, reliability, and costs from the supplied 30-day dataset.

## Features and stack

- Request, weighted error-rate, and known-cost KPIs; a daily traffic chart; and service performance table.
- Combined service selection, case-insensitive search, and inclusive date filters.
- Error-rate and latency insights comparing the latest seven selected days with the previous seven.
- Visible data-quality summary and expandable record-level audit.
- Responsive layout with loading, retry, empty, and invalid-date states.

Built with Next.js App Router, React, strict TypeScript, plain CSS, Recharts, Lucide React, and Vitest. No database, authentication, or external services are required.

## Installation and running

Minimum Node.js: **22.13.0 in the Node 22 line**. Node 24 LTS is recommended; supported engine ranges are `^22.13.0 || ^24.0.0 || >=26.0.0`. These satisfy the installed application and development dependencies. Use npm.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. No environment variables are needed.

For production:

```sh
npm run build
npm start
```

## Code layout

- `app/api/usage/route.ts`: imports the static dataset and returns normalized data.
- `app/components/`: dashboard, chart, service table, and quality audit.
- `lib/data/normalize-usage.ts`: validation, normalization, and duplicate handling.
- `lib/analytics/`: reusable filters, calculations, coverage checks, and insights.
- `data/service-usage.json`: unchanged source dataset.
- `types/usage.ts`: shared response and domain types.
- `tests/`: data, analytics, API, and chart regression tests.

All dashboard views derive from the same filtered records. Quality metadata is explicitly source-wide.

## API

`GET /api/usage` returns HTTP 200 with `{ data, metadata }`.

Records contain `date`, normalized `service` and `region`, nullable `requests`, `errors`, `p95_ms`, and `cost_usd`, plus `sourceRow` and `conflict` for traceability.

Metadata includes source, retained, fully valid, duplicate, and excluded record counts; invalid/missing metric counts; conflicting groups; affected records; and an `issues` array with row references and explanations. The primary UI shows five quality counters; additional counts remain available in the expandable audit and API.

Imperfect records are reported in metadata, not treated as server failures. Invalid dataset structure returns HTTP 500 with `INVALID_DATASET`; unexpected processing failures return HTTP 500 with `DATA_UNAVAILABLE`. Both use `{ error: { code, message } }`, log details server-side, and omit internal paths from responses. Responses use `Cache-Control: no-store`.

The JSON is imported into the server bundle, so production does not depend on runtime filesystem paths. Missing files or malformed JSON syntax fail the build. Dataset updates require a new production build; invalid records and dataset structure are still validated at request time.

## Data-cleaning decisions

- Require real ISO calendar dates and nonempty service/region identifiers. Exclude unidentifiable records with an audit explanation.
- Trim and lowercase service/region names.
- Remove only identical normalized records, comparing all source fields before sanitizing metrics. Different records sharing date/service/region are retained and flagged, never guessed away.
- Require finite, nonnegative metrics and safe-integer request/error counts. Errors exceeding requests become unavailable. Preserve other valid fields.
- Keep missing or invalid values as null, never zero. Show N/A when no valid value exists. Sum USD in integer cents.
- Calculate error rate as total errors / total requests using only records with both values valid. Zero denominators produce N/A.
- Report the mean of available daily p95 readings, with coverage; this is not an aggregate percentile.
- Show chart gaps for missing selected services, invalid request counts, or conflicts. Keep known daily values inspectable even when all plotted points are unavailable.
- Compare complete seven-day insight windows inside the selected range. Withhold unreliable comparisons. Error alerts require +0.5 percentage points and +50%; latency alerts require +100 ms and +50%. A zero error baseline uses the absolute threshold.

The supplied dataset has 241 source rows: one exact duplicate, two missing latency values, one negative cost, and one conflicting service/day group. After cleaning, 240 records remain with **44,817,354 requests**, **168,255 errors**, **0.3754% error rate**, and **$16,860.28 known cost**.

On October 19, `Payments-API` creates a second payments record after normalization, while web-gateway is missing. The record remains attributed as supplied; payments totals may be misattributed and comparisons for both affected services are withheld when that day is in a comparison window.

## Testing

```sh
npm test
npm run test:watch
npm run lint
npm run typecheck
npm run build
```

Tests cover normalization, duplicates and conflicts, invalid numbers, null/zero handling, weighted rates, inclusive and combined filters, daily coverage, insight windows, real dataset totals, API errors, and incomplete-chart disclosures. Browser smoke checks supplement these tests; they are not a comprehensive automated accessibility or end-to-end suite.

## Known limitations

- Conflicting service attribution requires clarification from the data producer.
- Daily coverage assumes this dataset's daily service cadence, not a complete multi-region reporting grid.
- Identical real observations cannot be distinguished without producer-issued record identifiers.
- Cost precision assumes two-decimal USD values; daily p95 values cannot yield a period-wide percentile.
- Insight thresholds are illustrative, not service SLOs. No signal does not mean healthy.
- The static dataset is bundled at build time. Optional sorting and exports are outside the core scope.
