// Ashby's answer mapped into Job, from minimal answers (no request reaches Ashby).
import { expect, test } from "bun:test";
import { board, boardOf, slugOf } from "../src/lib/ashby";

test("slugOf", () => {
  expect(slugOf("openai")).toBe("openai");
  expect(slugOf("https://jobs.ashbyhq.com/openai/abc")).toBe("openai");
  expect(slugOf("https://jobs.ashbyhq.com/Acme%20Inc")).toBe("Acme Inc");
});

test("boardOf: unlisted jobs left out, salary component, country name", () => {
  const r = board.parse({
    jobs: [
      {
        id: "a1",
        title: "Engineer",
        jobUrl: "https://jobs.ashbyhq.com/acme/a1",
        location: "Remote - EU",
        secondaryLocations: [{ location: "Berlin" }],
        address: { postalAddress: { addressCountry: "Germany" } },
        isRemote: true,
        workplaceType: "Remote",
        employmentType: "FullTime",
        publishedAt: "2026-12-01T00:00:00.000Z",
        descriptionHtml: "<p>Hi</p>",
        compensation: {
          compensationTierSummary: "€100K – €120K",
          summaryComponents: [
            { compensationType: "EquityPercentage", interval: "NONE" },
            { compensationType: "Salary", interval: "1 YEAR", currencyCode: "EUR", minValue: 100000, maxValue: 120000 },
          ],
        },
      },
      { id: "a2", title: "Hidden", jobUrl: "https://jobs.ashbyhq.com/acme/a2", isListed: false },
    ],
  });
  const b = boardOf("acme", r, true);
  expect(b.total).toBe(1);
  expect(b.jobs[0]).toMatchObject({ locations: ["Remote - EU", "Berlin"], country: "Germany", remote: true, workplaceType: "remote", employmentType: "full-time", descriptionText: "Hi" });
  expect(b.jobs[0]!.salary).toEqual({ min: 100000, max: 120000, currency: "EUR", period: "year", text: "€100K – €120K" });
});
