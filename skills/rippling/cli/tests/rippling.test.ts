// Rippling's board API through the real Client with a fake fetch (no request reaches Rippling): a board's rows are
// grouped by job, a job's answer is mapped into Job, a missing board or job is the user's input.
import { afterEach, describe, expect, test } from "bun:test";
import site from "../src/site";
import jobList from "../src/commands/job-list";
import jobShow from "../src/commands/job-show";
import { withBrowserHeaders } from "../src/runtime/browser-headers";
import { Client } from "../src/runtime/call";
import type { CommandCtx } from "../src/runtime/command";
import type { Board, Job } from "../src/lib/job";
import { slugOf } from "../src/lib/rippling";
import { failure, fakeFetch, makeDeps, tempHome } from "./helpers";

const CHROME = "Mozilla/5.0 (Macintosh) Chrome/999.0.0.0 Safari/537.36";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const ID = "2a8a41eb-013e-4977-bdbd-08f585766be7";
const row = (place: string) => ({ uuid: ID, name: "Shift Manager ", department: { id: "Ops", label: "Ops" }, url: `https://ats.rippling.com/acme/jobs/${ID}`, workLocation: { label: place, id: place } });

let home = tempHome();
afterEach(() => {
  home.cleanup();
  home = tempHome();
});

function rippling(answer: (url: string) => Response) {
  const fake = fakeFetch((r) => answer(r.url));
  const send = withBrowserHeaders(fake.fetch as never, { userAgent: () => CHROME, acceptLanguage: () => "en" });
  const c = new Client(site, makeDeps(send as never, home.dir).deps);
  const ctx: CommandCtx = { call: c.call, session: { ids: {} }, note: () => {} };
  return { ctx, calls: fake.calls };
}

test("slugOf", () => {
  expect(slugOf("Acme")).toBe("acme");
  expect(slugOf("https://ats.rippling.com/acme/jobs")).toBe("acme");
  expect(slugOf("https://ats.rippling.com/en-GB/acme/jobs/" + ID)).toBe("acme");
  expect(slugOf("https://ats.rippling.com/es-419/acme/jobs")).toBe("acme");
  expect(slugOf("https://ats.rippling.com/ab/jobs")).toBe("ab");
});

describe("job list", () => {
  test("one job per id, with every place its rows give", async () => {
    const { ctx, calls } = rippling(() => json([row("Austin, TX"), row("Idaho Falls, ID"), row("Austin, TX")]));
    const out = (await jobList.run({ company: "https://ats.rippling.com/acme/jobs" }, ctx)) as Board;
    expect(calls.map((r) => r.url)).toEqual(["https://api.rippling.com/platform/api/ats/v1/board/acme/jobs"]);
    expect(calls[0]!.headers["user-agent"]).toBe(site.headers!["user-agent"]!);
    expect(out.total).toBe(1);
    expect(out.jobs[0]).toMatchObject({ id: ID, title: "Shift Manager", location: "Austin, TX", locations: ["Austin, TX", "Idaho Falls, ID"], department: "Ops" });
  });
  test("a company with no Rippling board (404) is the user's input", async () => {
    const { ctx } = rippling(() => json({ error_code: "RESOURCE_NOT_FOUND" }, 404));
    expect((await failure(jobList.run({ company: "nope" }, ctx))).kind).toBe("input");
  });
});

describe("job show", () => {
  test("description, type, date and the first pay range", async () => {
    const { ctx, calls } = rippling(() =>
      json({
        uuid: ID,
        name: "Shift Manager",
        url: `https://ats.rippling.com/acme/jobs/${ID}`,
        companyName: "Acme Atomics",
        description: { company: "<p>About Acme</p>", role: "<p>Run shifts</p>" },
        workLocations: ["Austin, TX"],
        department: { name: "Nuclear Operations", base_department: "CEO" },
        employmentType: { label: "SALARIED_FT", id: "Salaried, full-time" },
        createdOn: "2026-08-24T14:10:07.693000-07:00",
        payRangeDetails: [{ location: "US", currency: "USD", frequency: "YEAR", rangeStart: 120000.0, rangeEnd: 150000.0, isRemote: false }],
      }),
    );
    const out = (await jobShow.run({ company: "acme", id: ID.toUpperCase() }, ctx)) as { company: Board["company"]; job: Job };
    expect(calls[0]!.url).toBe(`https://api.rippling.com/platform/api/ats/v1/board/acme/jobs/${ID}`);
    expect(out.company.name).toBe("Acme Atomics");
    expect(out.job).toMatchObject({
      department: "Nuclear Operations",
      employmentType: "full-time",
      employmentTypeText: "Salaried, full-time",
      salary: { min: 120000, max: 150000, currency: "USD", period: "year", text: null },
      postedAt: "2026-08-24T21:10:07.693Z",
      descriptionText: "About Acme\n\nRun shifts",
    });
  });
  test("an id that is no UUID never reaches fetch; a job that is gone (404) is the user's input", async () => {
    const { ctx, calls } = rippling(() => json({ error_code: "RESOURCE_NOT_FOUND" }, 404));
    expect((await failure(jobShow.run({ company: "acme", id: "../x" }, ctx))).kind).toBe("input");
    expect(calls).toEqual([]);
    expect((await failure(jobShow.run({ company: "acme", id: ID }, ctx))).kind).toBe("input");
  });
});
