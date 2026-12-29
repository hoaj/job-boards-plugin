// Lever's answer mapped into Job, from minimal answers (no request reaches Lever).
import { expect, test } from "bun:test";
import { boardOf, hostOf, postings, slugOf } from "../src/lib/lever";

test("slugOf and hostOf", () => {
  expect(slugOf("leverdemo")).toEqual({ slug: "leverdemo" });
  expect(slugOf("https://jobs.lever.co/leverdemo/abc")).toEqual({ slug: "leverdemo", region: "us" });
  expect(slugOf("https://jobs.eu.lever.co/acme")).toEqual({ slug: "acme", region: "eu" });
  expect(hostOf("eu")).toBe("api.eu.lever.co");
  expect(hostOf(undefined)).toBe("api.lever.co");
});

test("boardOf: workplace, commitment, pay; descriptions only with details", () => {
  const r = postings.parse([
    {
      id: "p1",
      text: "Engineer",
      hostedUrl: "https://jobs.lever.co/acme/p1",
      applyUrl: "https://jobs.lever.co/acme/p1/apply",
      categories: { commitment: "Full-time", location: "Paris", team: "Core", department: "Eng", allLocations: ["Paris", "Lyon"] },
      country: "FR",
      workplaceType: "remote",
      createdAt: 1767225600000,
      descriptionBody: "<p>Body</p>",
      opening: "<p>Open</p>",
      lists: [{ text: "You", content: "<li>x</li>" }],
      salaryRange: { min: 50000, max: 60000, currency: "EUR", interval: "per-year-salary" },
    },
  ]);
  const j = boardOf("acme", "us", r, true).jobs[0]!;
  expect(j).toMatchObject({ id: "p1", locations: ["Paris", "Lyon"], country: "FR", remote: true, workplaceType: "remote", employmentType: "full-time", postedAt: "2026-01-01T00:00:00.000Z" });
  expect(j.salary).toEqual({ min: 50000, max: 60000, currency: "EUR", period: "year", text: null });
  expect(j.descriptionText).toBe("Open\n\nBody\n\nYou\n\n- x");
  expect(boardOf("acme", "us", r, false).jobs[0]!.descriptionHtml).toBe(null);
  expect(boardOf("acme", "eu", r, false).company.url).toBe("https://jobs.eu.lever.co/acme");
});
