import type { serviceSummaries } from "../../lib/analytics/calculations";
import type { Insight } from "../../lib/analytics/insights";
import { number, money, rate } from "../../lib/format";

export default function ServiceTable({
  rows,
  insights,
}: {
  rows: ReturnType<typeof serviceSummaries>;
  insights: Insight[];
}) {
  return (
    <section className="panel service-panel">
      <div className="section-heading">
        <div>
          <h2>
            Service performance{" "}
            <span className="count-pill">{rows.length}</span>
          </h2>
          <p>
            Totals for the selected period · latency is the mean of available
            daily p95 values
          </p>
        </div>
      </div>
      <div className="table-scroll">
        <table>
          <caption className="visually-hidden">
            Service metrics for the selected filters
          </caption>
          <thead>
            <tr>
              <th>Service</th>
              <th>Requests</th>
              <th>Errors</th>
              <th>Error rate</th>
              <th>Mean daily p95</th>
              <th>Cost (USD)</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const attention = insights.some(
                (insight) =>
                  insight.service === row.service && insight.kind === "warning",
              );
              const qualityIssue =
                row.hasConflict ||
                row.days !== row.expectedDays ||
                row.missingRequests > 0 ||
                row.missingErrorPairs > 0 ||
                row.missingCost > 0 ||
                row.latencyCount !== row.records;
              return (
                <tr key={row.service}>
                  <th scope="row">
                    <span className="service-name">{row.service}</span>
                    <small>
                      {row.days}/{row.expectedDays} days reported
                    </small>
                  </th>
                  <td>
                    {number(row.requests)}
                    {row.missingRequests > 0 && <small>Partial total</small>}
                  </td>
                  <td>
                    {number(row.errors)}
                    {row.missingErrorPairs > 0 && (
                      <small>Incomplete pairs</small>
                    )}
                  </td>
                  <td>{rate(row.errorRate)}</td>
                  <td>
                    {row.meanP95 === null
                      ? "N/A"
                      : `${Math.round(row.meanP95)} ms`}
                    <small>
                      {row.latencyCount}/{row.records} readings
                    </small>
                  </td>
                  <td>
                    {money(row.cost)}
                    {row.missingCost > 0 && <small>Partial total</small>}
                  </td>
                  <td>
                    <span
                      className={`badge ${attention ? "badge-alert" : qualityIssue ? "badge-quality" : "badge-neutral"}`}
                    >
                      {attention
                        ? "Attention"
                        : qualityIssue
                          ? "Check data"
                          : "No signal"}
                    </span>
                  </td>
                </tr>
              );
            })}
            {!rows.length && (
              <tr>
                <td colSpan={7} className="empty">
                  No service data to display.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
