// Personio's parsed XML feed mapped into Job, from minimal feeds (no request reaches Personio).
import { expect, test } from "bun:test";
import { boardOf, feed, lacksDescription, slugOf } from "../src/lib/personio";

test("slugOf", () => {
  expect(slugOf("Acme")).toBe("acme");
  expect(slugOf("https://acme.jobs.personio.de/job/1")).toBe("acme");
  expect(slugOf("acme.jobs.personio.com")).toBe("acme");
});

test("an empty feed", () => {
  expect(boardOf("acme", feed.parse({ "workzag-jobs": "" }), true).jobs).toEqual([]);
});

test("boardOf: offices, employment, English descriptions by id", () => {
  const f = feed.parse({
    "workzag-jobs": {
      position: [
        { id: "1", name: "Engineer", subcompany: "Acme GmbH", office: "Munich", additionalOffices: { office: ["Berlin"] }, employmentType: "permanent", schedule: "full-time", createdAt: "2026-12-03T10:48:46+00:00", jobDescriptions: "" },
      ],
    },
  });
  const en = feed.parse({ "workzag-jobs": { position: [{ id: "1", name: "Engineer", jobDescriptions: { jobDescription: [{ name: "Role", value: "<p>Build</p>" }] } }] } });
  expect(lacksDescription(f)).toBe(true);
  const b = boardOf("acme", f, true, en);
  expect(b.company).toEqual({ slug: "acme", name: "Acme GmbH", url: "https://acme.jobs.personio.de" });
  expect(b.jobs[0]).toMatchObject({ url: "https://acme.jobs.personio.de/job/1", locations: ["Munich", "Berlin"], employmentType: "full-time", postedAt: "2026-12-03T10:48:46.000Z", descriptionText: "Role\n\nBuild" });
  expect(boardOf("acme", f, false, en).jobs[0]!.descriptionHtml).toBe(null);
});
