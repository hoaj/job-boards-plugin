// Greenhouse's answer mapped into Job, from minimal answers (no request reaches Greenhouse).
import { describe, expect, test } from "bun:test";
import { board, boardOf, slugOf } from "../src/lib/greenhouse";
import { employmentOf, isoOf, periodOf, salaryOf, textOf } from "../src/lib/job";

describe("slugOf", () => {
  test("board links and tokens", () => {
    expect(slugOf("stripe")).toBe("stripe");
    expect(slugOf("https://job-boards.greenhouse.io/stripe")).toBe("stripe");
    expect(slugOf("https://boards.greenhouse.io/stripe/jobs/123")).toBe("stripe");
    expect(slugOf("job-boards.eu.greenhouse.io/acme")).toBe("acme");
    expect(slugOf("https://boards.greenhouse.io/embed/job_board?for=acme")).toBe("acme");
  });
});

describe("boardOf", () => {
  test("pay in cents, offices as extra locations, escaped HTML", () => {
    const r = board.parse({
      jobs: [
        {
          id: 7,
          title: " Engineer ",
          absolute_url: "https://example.com/jobs?gh_jid=7",
          location: { name: "Berlin" },
          first_published: "2026-12-01T10:00:00-05:00",
          updated_at: "2026-12-02T10:00:00-05:00",
          company_name: "Acme",
          pay_input_ranges: [{ min_cents: 10000000, max_cents: 12000000, currency_type: "eur", title: "Annual Salary" }],
          content: "&lt;p&gt;Hello &amp;amp; welcome&lt;/p&gt;",
          departments: [{ name: "R&D" }],
          offices: [{ name: "Berlin" }, { name: "Remote" }],
        },
      ],
    });
    const b = boardOf("acme", r);
    expect(b.company).toEqual({ slug: "acme", name: "Acme", url: "https://job-boards.greenhouse.io/acme" });
    const j = b.jobs[0]!;
    expect(j.id).toBe("7");
    expect(j.title).toBe("Engineer");
    expect(j.locations).toEqual(["Berlin", "Remote"]);
    expect(j.salary).toEqual({ min: 100000, max: 120000, currency: "EUR", period: "year", text: "Annual Salary" });
    expect(j.postedAt).toBe("2026-12-01T15:00:00.000Z");
    expect(j.descriptionHtml).toBe("<p>Hello &amp; welcome</p>");
    expect(j.descriptionText).toBe("Hello & welcome");
    expect(j.department).toBe("R&D");
  });

  test("a board with no jobs", () => {
    expect(boardOf("acme", board.parse({ jobs: [] }))).toEqual({ company: { slug: "acme", name: null, url: "https://job-boards.greenhouse.io/acme" }, total: 0, jobs: [] });
  });
});

describe("job helpers", () => {
  test("employment words", () => {
    expect(employmentOf("Regular Full Time (Salary)").employmentType).toBe("full-time");
    expect(employmentOf("PartTime").employmentType).toBe("part-time");
    expect(employmentOf("Intern").employmentType).toBe("internship");
    expect(employmentOf("permanent", "full-or-part-time").employmentType).toBe("full-time");
    expect(employmentOf("Contractor").employmentType).toBe("contract");
    expect(employmentOf(null)).toEqual({ employmentType: null, employmentTypeText: null });
  });
  test("periods, salaries, times, text", () => {
    expect(periodOf("per-year-salary")).toBe("year");
    expect(periodOf("1 HOUR")).toBe("hour");
    expect(periodOf("something")).toBe(null);
    expect(salaryOf({ min: 0, max: null, text: "" })).toBe(null);
    expect(isoOf(1767225600000)).toBe("2026-01-01T00:00:00.000Z");
    expect(isoOf("2026-12-15 10:26:39 UTC")).toBe("2026-12-15T10:26:39.000Z");
    expect(isoOf("2026-05-29")).toBe("2026-05-29");
    expect(isoOf("not a date")).toBe(null);
    expect(textOf("<ul><li>a</li><li>b</li></ul>")).toBe("- a\n- b");
  });
});
