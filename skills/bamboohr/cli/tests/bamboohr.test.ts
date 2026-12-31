// BambooHR's careers JSON through the real Client with a fake fetch (made-up answers, no request reaches BambooHR).
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import site from "../src/site";
import jobList from "../src/commands/job-list";
import jobShow from "../src/commands/job-show";
import { slugOf } from "../src/lib/bamboohr";
import { clearRobots } from "../src/lib/robots";
import { withBrowserHeaders } from "../src/runtime/browser-headers";
import { Client } from "../src/runtime/call";
import type { CommandCtx } from "../src/runtime/command";
import type { Board, Job } from "../src/lib/job";
import { failure, fakeFetch, makeDeps, tempHome } from "./helpers";

const CHROME = "Mozilla/5.0 (Macintosh) Chrome/999.0.0.0 Safari/537.36";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

let home = tempHome();
beforeEach(clearRobots);
afterEach(() => {
  home.cleanup();
  home = tempHome();
});

function client(answer: (url: string) => Response, robots = "User-agent: *\nDisallow:") {
  const fake = fakeFetch((r) => (r.url.endsWith("/robots.txt") ? new Response(robots) : answer(r.url)));
  const send = withBrowserHeaders(fake.fetch as never, { userAgent: () => CHROME, acceptLanguage: () => "en" });
  const c = new Client(site, makeDeps(send as never, home.dir).deps);
  const ctx: CommandCtx = { call: c.call, session: { ids: {} }, note: () => {} };
  return { ctx, calls: fake.calls };
}

const opening = {
  id: "7",
  jobOpeningName: "Sales Lead ",
  departmentLabel: "Sales",
  employmentStatusLabel: "Full-Time",
  location: { city: null, state: null },
  atsLocation: { country: "Netherlands", state: null, province: null, city: null },
  isRemote: null,
  locationType: "1",
};

test("slugOf", () => {
  expect(slugOf("Eco")).toBe("eco");
  expect(slugOf("https://eco.bamboohr.com/careers/23")).toBe("eco");
  expect(() => slugOf("https://www.bamboohr.com")).toThrow();
});

describe("job list", () => {
  test("title, remote place, department and type", async () => {
    const { ctx, calls } = client(() => json({ meta: { totalCount: 1 }, result: [opening] }));
    const out = (await jobList.run({ company: "eco" }, ctx)) as Board;
    expect(calls.map((r) => r.url)).toEqual(["https://eco.bamboohr.com/robots.txt", "https://eco.bamboohr.com/careers/list"]);
    expect(calls[1]!.headers["user-agent"]).toBe(site.headers!["user-agent"]!);
    expect(out.jobs[0]).toMatchObject({
      id: "7",
      title: "Sales Lead",
      url: "https://eco.bamboohr.com/careers/7",
      location: "Netherlands",
      country: "Netherlands",
      remote: true,
      workplaceType: "remote",
      department: "Sales",
      employmentType: "full-time",
      descriptionText: null,
    });
  });
  test("a redirect to bamboohr.com, a 401 and a 404 are the user's input", async () => {
    for (const answer of [() => new Response(null, { status: 302, headers: { location: "https://www.bamboohr.com" } }), () => json({}, 401), () => json({}, 404)]) {
      clearRobots();
      const { ctx } = client(answer);
      expect((await failure(jobList.run({ company: "gone" }, ctx))).kind).toBe("input");
    }
  });
  test("a closed account (its expired page) is the user's input", async () => {
    const { ctx } = client(() => new Response('<html><body><div id="trialExpiredRoot"></div></body></html>', { headers: { "content-type": "text/html" } }));
    expect((await failure(jobList.run({ company: "old" }, ctx))).kind).toBe("input");
  });
  test("a disallowed path is the user's input and is not requested", async () => {
    const { ctx, calls } = client(() => json({ result: [] }), "User-agent: *\nDisallow: /careers");
    expect((await failure(jobList.run({ company: "eco" }, ctx))).kind).toBe("input");
    expect(calls.map((r) => r.url)).toEqual(["https://eco.bamboohr.com/robots.txt"]);
  });
});

describe("job show", () => {
  const detail = (compensation: string | null) => ({
    meta: {},
    result: { jobOpening: { ...opening, locationType: "2", location: { city: "Austin", state: "Texas", addressCountry: "United States" }, description: "<p>Sell things</p>", compensation, datePosted: "2026-12-05" } },
  });
  test("description, date, place with country and published pay", async () => {
    const { ctx } = client(() => json(detail("$35-$45 Hour")));
    const out = (await jobShow.run({ company: "eco", id: "7" }, ctx)) as { job: Job };
    expect(out.job).toMatchObject({
      location: "Austin, Texas, United States",
      workplaceType: "hybrid",
      remote: false,
      postedAt: "2026-12-05",
      descriptionText: "Sell things",
      salary: { min: null, max: null, currency: null, period: null, text: "$35-$45 Hour" },
    });
  });
  test('pay of "0.00" is none; a bad id never reaches fetch', async () => {
    const { ctx, calls } = client(() => json(detail("0.00")));
    expect(((await jobShow.run({ company: "eco", id: "7" }, ctx)) as { job: Job }).job.salary).toBeNull();
    const before = calls.length;
    expect((await failure(jobShow.run({ company: "eco", id: "../7" }, ctx))).kind).toBe("input");
    expect(calls).toHaveLength(before);
  });
});
