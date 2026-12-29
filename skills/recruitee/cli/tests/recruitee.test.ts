// Recruitee's answer mapped into Job, from minimal answers (no request reaches Recruitee).
import { expect, test } from "bun:test";
import { boardOf, offers, slugOf } from "../src/lib/recruitee";

test("slugOf", () => {
  expect(slugOf("Bunq")).toBe("bunq");
  expect(slugOf("https://bunq.recruitee.com/o/x")).toBe("bunq");
  expect(slugOf("https://www.recruitee.com")).toBe("https://www.recruitee.com");
});

test("boardOf: workplace, pay as strings, deadline", () => {
  const r = offers.parse({
    offers: [
      {
        id: 5,
        title: "Engineer",
        careers_url: "https://acme.recruitee.com/o/engineer",
        company_name: "Acme",
        location: "Amsterdam, Netherlands",
        locations: [{ city: "Amsterdam", country: "Netherlands", country_code: "NL" }],
        country_code: "NL",
        remote: false,
        hybrid: true,
        employment_type_code: "fulltime_permanent",
        published_at: "2026-12-15 10:26:39 UTC",
        close_at: "2027-01-31",
        salary: { min: "4000", max: "5000", period: "month", currency: "EUR" },
        description: "<p>A</p>",
        requirements: "<p>B</p>",
      },
    ],
  });
  const j = boardOf("acme", r, true).jobs[0]!;
  expect(j).toMatchObject({ id: "5", country: "NL", remote: false, workplaceType: "hybrid", employmentType: "full-time", postedAt: "2026-12-15T10:26:39.000Z", applicationDeadline: "2027-01-31", descriptionText: "A\n\nB" });
  expect(j.salary).toEqual({ min: 4000, max: 5000, currency: "EUR", period: "month", text: null });
});
