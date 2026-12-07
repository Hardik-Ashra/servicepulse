# ServicePulse

**A service-usage analytics dashboard for traffic, reliability, cost, and data quality.**

ServicePulse turns a supplied 30-day usage dataset into an interactive dashboard for exploring eight services. It combines high-level operational metrics with service-level breakdowns, daily traffic trends, automatic signals, and a transparent audit of imperfect source records.

<p align="center">
  <a href="https://servicepulse-one.vercel.app/"><strong>Live demo</strong></a>
  ·
  <a href="https://github.com/Hardik-Ashra/servicepulse"><strong>Source code</strong></a>
</p>

## Dashboard preview

![ServicePulse dashboard overview](docs/screenshots/dashboard-overview.webp)

*Full-period overview for October 1–30, 2026.*

### Service performance

![Service performance table](docs/screenshots/service-performance.webp)

The table compares requests, errors, weighted error rate, mean available daily p95 latency, known cost, and data/status context for each service.

### Data-quality audit

![Data quality summary and audit events](docs/screenshots/data-quality-audit.webp)

The audit explains how duplicate, invalid, missing, and conflicting source values are handled. It keeps the original data issues visible instead of silently converting unknown values to zero or guessing service attribution.

### Filtered service view

![Filtered dashboard for a selected service and date range](docs/screenshots/filtered-service-view.webp)

The dashboard supports combined service selection and date-range filtering. The KPI cards, chart, and insights respond to the selected view.

## Features

- **Operational KPIs:** total requests, overall weighted error rate, and known cost.
- **Daily traffic chart:** plots daily request volume and preserves gaps where totals are incomplete or ambiguous.
- **Service performance table:** compares eight services across requests, errors, error rate, latency, cost, and status.
- **Combined filtering:** service selection, case-insensitive service search, and inclusive start/end date filters.
- **Automatic signals:** compares the latest seven selected days with the preceding seven days for error-rate and latency changes.
- **Data-quality summary:** reports source records, removed duplicates, invalid metrics, missing metrics, and conflicting groups.
- **Expandable audit:** exposes record-level issues and the cleaning decisions behind the displayed totals.
- **Resilient UI states:** includes loading, retry, empty-selection, and invalid-date handling.
- **API:** exposes normalized usage records and data-quality metadata through `GET /api/usage`.

## Technology

- [Next.js](https://nextjs.org/) App Router
- [React](https://react.dev/)
- [TypeScript](https://www.typescriptlang.org/) with strict type checking
- [Recharts](https://recharts.org/) for the daily usage chart
- [Lucide React](https://lucide.dev/) for icons
- Plain CSS for styling
- [Vitest](https://vitest.dev/) for automated tests

The application uses a bundled JSON dataset. It does not require a database, authentication provider, or external API service.

## Dataset and data-quality decisions

The supplied dataset contains **241 source records** covering **October 1–30, 2026** and eight services.

The current source-wide audit reports:

| Audit item | Count |
|---|---:|
| Source records | 241 |
| Exact normalized duplicates removed | 1 |
| Invalid metric values | 1 |
| Missing metric values | 2 |
| Conflicting groups | 1 |
| Records retained after cleaning | 240 |
| Fully valid retained records | 235 |
| Records excluded | 0 |

### Cleaning rules

- Service and region identifiers are trimmed and normalized for consistent grouping.
- Only identical normalized records are removed as duplicates.
- Different records sharing the same date, service, and region are retained and flagged as a conflict; the application does not guess which record is correct or silently reassign it.
- Metrics must be finite and non-negative. Request and error counts must also be safe integers.
- Missing or invalid metric values remain unavailable (`null`) rather than being converted to zero. Other valid fields on the record are retained.
- Errors greater than requests are treated as unavailable.
- Monetary values are summed using integer-cent precision.
- Source-wide audit counts remain fixed when dashboard filters change; filtered analytics and source-wide quality metadata are intentionally distinct.

### Dataset-level totals

For the full dataset, the dashboard reports:

| Metric | Value |
|---|---:|
| Requests | 44,817,354 |
| Errors | 168,255 |
| Weighted error rate | 0.3754% |
| Known cost | $16,860.28 USD |

These totals reflect available, validated values. The known-cost total excludes the invalid cost value.

### Important interpretation notes

- Overall error rate is calculated as total valid errors divided by total valid requests, not as an average of per-record percentages.
- The latency figure is the **mean of available daily p95 readings**. It is not a percentile calculated across all requests.
- Missing or ambiguous daily totals are shown as chart gaps, not zero-height points.
- The October 19 payments attribution conflict is retained as reported and flagged. Payments totals may therefore be misattributed; affected service comparisons are withheld when the conflict falls inside a comparison window.
- Automatic signals use transparent comparison rules. They are illustrative indicators, not configured service-level objectives (SLOs).

## Automatic signal rules

The insights panel compares the latest seven days in the selected range with the immediately preceding seven days. It withholds comparisons when the required windows are incomplete or affected by ambiguous data.

- **Error-rate signal:** requires an increase of at least 0.5 percentage points and at least 50%.
- **Latency signal:** requires an increase of at least 100 ms and at least 50%.
- A zero error-rate baseline is handled using the absolute threshold.
- No signal means no configured threshold was crossed; it does not prove that a service is healthy.

## API

### `GET /api/usage`

Returns normalized usage data and source-wide quality metadata.

Successful response shape:

```json
{
  "data": [
    {
      "date": "2026-10-01",
      "service": "auth-api",
      "region": "us-east",
      "requests": 12345,
      "errors": 12,
      "p95_ms": 97,
      "cost_usd": 12.34,
      "sourceRow": 1,
      "conflict": false
    }
  ],
  "metadata": {
    "totalRecords": 241,
    "retainedRecords": 240,
    "fullyValidRecords": 235,
    "duplicateRecords": 1,
    "excludedRecords": 0,
    "invalidMetricValues": 1,
    "missingMetricValues": 2,
    "conflictingGroups": 1,
    "affectedRecords": 5,
    "issues": []
  }
}
```

The example illustrates the response structure; actual record values and metadata are supplied by the dataset.

- Unavailable metrics are represented as `null`.
- `metadata.issues` provides row references and explanations for detected data-quality events.
- Responses use `Cache-Control: no-store`.
- Invalid dataset structure returns HTTP 500 with `INVALID_DATASET`.
- Unexpected processing failures return HTTP 500 with `DATA_UNAVAILABLE`.
- Error responses use `{ "error": { "code": "...", "message": "..." } }` and do not expose internal filesystem paths.

## Project structure

```text
servicepulse/
├── app/
│   ├── api/usage/route.ts       # Usage API endpoint
│   ├── components/              # Dashboard, chart, table, audit UI
│   ├── globals.css              # Application styles
│   ├── layout.tsx
│   └── page.tsx
├── data/
│   └── service-usage.json       # Supplied source dataset
├── docs/
│   └── screenshots/             # README screenshots
├── lib/
│   ├── analytics/               # Metrics, filters, coverage, insights
│   └── data/                    # Validation and normalization
├── tests/                       # Unit and API regression tests
├── types/                       # Shared domain types
├── package.json
└── README.md
```

## Run locally

### Requirements

- Node.js `^22.13.0 || ^24.0.0 || >=26.0.0`
- npm

### Install and start

```bash
git clone https://github.com/Hardik-Ashra/servicepulse.git
cd servicepulse
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

No environment variables are required.

### Production build

```bash
npm run build
npm start
```

## Quality checks

Run the project checks before opening a pull request or deploying:

```bash
npm test
npm run lint
npm run typecheck
npm run build
```

Run tests in watch mode during development:

```bash
npm run test:watch
```

The test suite covers data normalization, duplicate and conflict handling, invalid and missing values, calculations, filtering, daily coverage, insight windows, dataset totals, API behavior, and chart regression cases.

## Deployment

The production application is deployed on Vercel:

**https://servicepulse-one.vercel.app/**

The dataset is imported into the server bundle at build time. Updating the JSON dataset requires a new production build; runtime filesystem paths are not required.

## Known limitations

- The October 19 service-attribution conflict requires clarification from the data producer.
- Daily coverage follows the cadence represented in the supplied dataset; it is not a complete service-by-region reporting grid.
- Identical real-world observations cannot be distinguished without producer-issued record identifiers.
- Cost precision assumes two-decimal USD values.
- Daily p95 readings cannot be combined into a period-wide percentile.
- Insight thresholds are illustrative and should be replaced with service-specific SLOs for operational use.
- The dataset is static and bundled at build time. Database persistence, authentication, exports, and live ingestion are outside the current scope.

---

Built as a full-stack engineering take-home project.
