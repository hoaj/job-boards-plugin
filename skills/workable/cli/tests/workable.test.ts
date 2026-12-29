// Workable's answer mapped into Job, from minimal answers (no request reaches Workable).
import { expect, test } from "bun:test";
import { account, boardOf, slugOf } from "../src/lib/workable";

test("slugOf", () => {
  expect(slugOf("huggingface")).toBe("huggingface");
  expect(slugOf("https://apply.workable.com/huggingface/")).toBe("huggingface");
  expect(slugOf("https://apply.workable.com/huggingface/j/ABC")).toBe("huggingface");
});

test("boardOf: visible locations, remote, date", () => {
  const r = account.parse({
    name: "Acme",
    jobs: [
      {
        shortcode: "ABC",
        title: "Engineer",
        url: "https://apply.workable.com/j/ABC",
        employment_type: "Full-time",
        telecommuting: true,
        published_on: "2026-05-29",
        locations: [
          { country: "France", countryCode: "FR", city: "Paris", region: "Île-de-France" },
          { country: "Spain", countryCode: "ES", city: "Madrid", hidden: true },
        ],
        description: "<p>x</p>",
      },
      { shortcode: "DEF", title: "Clerk", url: "https://apply.workable.com/j/DEF", country: "Greece", city: "Athens", telecommuting: false },
    ],
  });
  const b = boardOf("acme", r);
  expect(b.company.name).toBe("Acme");
  expect(b.jobs[0]).toMatchObject({ locations: ["Paris, Île-de-France, France"], country: "FR", remote: true, workplaceType: "remote", postedAt: "2026-05-29", employmentType: "full-time" });
  expect(b.jobs[1]).toMatchObject({ locations: ["Athens, Greece"], country: "Greece", remote: null, workplaceType: null });
});
