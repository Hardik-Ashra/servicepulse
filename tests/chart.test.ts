import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import UsageChart from "../app/components/UsageChart";

it("keeps known daily values inspectable when all chart points are incomplete", () => {
  const html = renderToStaticMarkup(
    createElement(UsageChart, {
      data: [
        {
          date: "2026-10-19",
          requests: null,
          knownRequests: 1000,
          complete: false,
        },
      ],
    }),
  );
  expect(html).toContain("No complete daily totals");
  expect(html).toContain("View daily values");
  expect(html).toContain("1,000");
  expect(html).toContain("Incomplete or ambiguous");
});
