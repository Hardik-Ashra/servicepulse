"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { dailyUsage } from "../../lib/analytics/calculations";

export default function UsageChart({
  data,
}: {
  data: ReturnType<typeof dailyUsage>;
}) {
  return (
    <>
      {!data.some((point) => point.requests !== null) ? (
        <div className="empty chart-empty">
          No complete daily totals in this selection. Check data quality or
          change your filters.
        </div>
      ) : (
        <div
          className="chart-container"
          role="img"
          aria-label="Daily request totals. Gaps indicate missing or ambiguous data. Exact values are available in the daily data disclosure below."
        >
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <LineChart
              data={data}
              margin={{ top: 16, right: 14, bottom: 8, left: 6 }}
              accessibilityLayer
            >
              <CartesianGrid
                stroke="#e7ecf2"
                vertical={false}
                strokeDasharray="3 5"
              />
              <XAxis
                dataKey="date"
                tickFormatter={(date: string) =>
                  date.slice(5).replace("-", "/")
                }
                tickLine={false}
                axisLine={false}
                minTickGap={30}
                tick={{ fill: "#64748b", fontSize: 12 }}
              />
              <YAxis
                tickFormatter={(value: number) =>
                  value >= 1e6
                    ? `${(value / 1e6).toFixed(1)}m`
                    : `${Math.round(value / 1000)}k`
                }
                tickLine={false}
                axisLine={false}
                width={54}
                tick={{ fill: "#64748b", fontSize: 12 }}
                domain={[0, "auto"]}
              />
              <Tooltip
                formatter={(value) => [
                  Number(value).toLocaleString("en-US"),
                  "Requests",
                ]}
                contentStyle={{
                  borderRadius: 12,
                  border: "1px solid #e2e8f0",
                  fontSize: 13,
                }}
              />
              <Line
                type="linear"
                dataKey="requests"
                name="Requests"
                stroke="#2563eb"
                strokeWidth={2.5}
                dot={data.length <= 7}
                activeDot={{ r: 5 }}
                connectNulls={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
      {data.length > 0 && (
        <details className="daily-details">
          <summary>View daily values</summary>
          <div className="table-scroll">
            <table>
              <caption className="visually-hidden">
                Daily requests and coverage
              </caption>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Known requests</th>
                  <th>Coverage</th>
                </tr>
              </thead>
              <tbody>
                {data.map((point) => (
                  <tr key={point.date}>
                    <td>{point.date}</td>
                    <td>
                      {point.knownRequests?.toLocaleString("en-US") ?? "N/A"}
                    </td>
                    <td>
                      {point.complete ? "Complete" : "Incomplete or ambiguous"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </>
  );
}
