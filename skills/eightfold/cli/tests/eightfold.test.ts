// Eightfold through the real Client with a fake fetch (no request reaches Eightfold): the careers page names the domain
// and API, job list pages through it, job show reads one position, a missing tenant or job is the user's input.
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import site from "../src/site";
import jobList from "../src/commands/job-list";
import jobShow from "../src/commands/job-show";
import { withBrowserHeaders } from "../src/runtime/browser-headers";
import { Client } from "../src/runtime/call";
import type { CommandCtx } from "../src/runtime/command";
import { clearRobots } from "../src/lib/robots";
import type { Board, Job } from "../src/lib/job";
import { tenantOf, timing } from "../src/lib/eightfold";
import { failure, fakeFetch, makeDeps, tempHome } from "./helpers";

const CHROME = "Mozilla/5.0 (Macintosh) Chrome/999.0.0.0 Safari/537.36";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const html = (body: string) => new Response(body, { headers: { "content-type": "text/html; charset=utf-8" } });
const branding = (domain: string) => `<code id="branding-data" style="display: none;">{&#34;domain&#34;: &#34;${domain}&#34;}</code>`;
const PCSX_PAGE = `<html><head><title>Careers at Acme Corp</title></head><body>${branding("acme.com")}<code id="pcsx-data">{}</code></body></html>`;
const V2_PAGE = `<html><head><title> Careers at Old Co</title></head><body>${branding("old.com")}</body></html>`;
const position = (id: number) => ({
  id,
  displayJobId: `JR${id}`,
  name: `Engineer ${id}`,
  locations: ["India, Pune"],
  standardizedLocations: ["Pune, MH, IN"],
  postedTs: 1798588800,
  department: "Engineering",
  workLocationOption: "remote",
  atsJobId: `JR${id}`,
  positionUrl: `/careers/job/${id}`,
});

let home = tempHome();
const saved = { ...timing };
beforeEach(() => {
  Object.assign(timing, { pauseMs: 0, backoffMs: [0, 0] });
  clearRobots();
});
afterEach(() => {
  Object.assign(timing, saved);
  home.cleanup();
  home = tempHome();
});

function eightfold(answer: (url: URL) => Response) {
  const fake = fakeFetch((r) => answer(new URL(r.url)));
  const send = withBrowserHeaders(fake.fetch as never, { userAgent: () => CHROME, acceptLanguage: () => "en" });
  const c = new Client(site, makeDeps(send as never, home.dir).deps);
  const ctx: CommandCtx = { call: c.call, session: { ids: {} }, note: () => {} };
  return { c, ctx, calls: fake.calls };
}

test("tenantOf", () => {
  expect(tenantOf("Micron")).toBe("micron");
  expect(tenantOf("https://micron.eightfold.ai/careers?domain=micron.com")).toBe("micron");
});

describe("job list", () => {
  test("a tenant whose job numbers are numbers, not strings", async () => {
    const { ctx } = eightfold((u) =>
      u.pathname === "/careers" ? html(PCSX_PAGE) : json({ status: 200, data: { count: 1, positions: [{ ...position(1), atsJobId: 4711, displayJobId: 12 }] } }),
    );
    expect(((await jobList.run({ company: "micron", start: 0 }, ctx)) as Board).jobs[0]!.requisitionId).toBe("4711");
  });

  test("a PCSX site: the careers page's domain, then every page of 10 on the tenant's host", async () => {
    const { ctx, calls } = eightfold((u) => {
      if (u.pathname === "/careers") return html(PCSX_PAGE);
      const start = Number(u.searchParams.get("start"));
      return json({ status: 200, data: { count: 12, positions: start === 0 ? Array.from({ length: 10 }, (_, i) => position(i + 1)) : [position(11), position(12), position(1)] } });
    });
    const out = (await jobList.run({ company: "https://acme.eightfold.ai/careers", start: 0 }, ctx)) as Board;
    expect(calls.map((r) => r.url)).toEqual([
      "https://acme.eightfold.ai/robots.txt",
      "https://acme.eightfold.ai/careers",
      "https://acme.eightfold.ai/api/pcsx/search?domain=acme.com&query=&location=&start=0",
      "https://acme.eightfold.ai/api/pcsx/search?domain=acme.com&query=&location=&start=10",
    ]);
    expect(calls[0]!.headers["user-agent"]).toBe(site.headers!["user-agent"]!);
    expect(out.company).toEqual({ slug: "acme", name: "Acme Corp", url: "https://acme.eightfold.ai/careers" });
    expect(out.total).toBe(12); // a position paged twice is listed once
    expect(out.jobs[0]).toMatchObject({
      id: "1",
      title: "Engineer 1",
      url: "https://acme.eightfold.ai/careers/job/1?domain=acme.com",
      location: "India, Pune",
      country: "IN",
      remote: true,
      workplaceType: "remote",
      department: "Engineering",
      postedAt: "2026-12-30T00:00:00.000Z",
      requisitionId: "JR1",
      descriptionHtml: null,
    });
  });
  test("start and max read a part of the list and next says where to go on", async () => {
    const list = (u: URL) => {
      if (u.pathname === "/careers") return html(PCSX_PAGE);
      const start = Number(u.searchParams.get("start"));
      return json({ data: { count: 35, positions: Array.from({ length: Math.min(10, 35 - start) }, (_, i) => position(start + i + 1)) } });
    };
    const starts = (calls: { url: string }[]) => calls.map((r) => new URL(r.url)).filter((u) => u.pathname === "/api/pcsx/search").map((u) => u.searchParams.get("start"));
    const read = async (args: { start: number; max?: number }) => {
      const { ctx, calls } = eightfold(list);
      const out = (await jobList.run({ company: "acme", ...args }, ctx)) as Board & { next: number | null };
      return { starts: starts(calls), ids: out.jobs.map((j) => Number(j.id)), next: out.next };
    };
    const first = await read({ start: 0, max: 15 });
    expect(first).toMatchObject({ starts: ["0", "10"], next: 20 });
    expect(first.ids).toHaveLength(20); // whole pages
    const rest = await read({ start: 20, max: 20 });
    expect(rest).toMatchObject({ starts: ["20", "30"], next: null });
    expect(rest.ids).toEqual(Array.from({ length: 15 }, (_, i) => i + 21));
    expect((await read({ start: 0 })).next).toBeNull();
    expect((await read({ start: 30, max: 5 })).next).toBeNull(); // the list ends there
    expect(jobList.args.parse({ company: "acme" })).toEqual({ company: "acme", start: 0 });
    expect(jobList.args.safeParse({ company: "acme", start: 5 }).success).toBe(false);
  });
  test("an older site (no code#pcsx-data) is read from apply/v2", async () => {
    const { ctx, calls } = eightfold((u) =>
      u.pathname === "/careers"
        ? html(V2_PAGE)
        : json({ count: 1, branding: { companyName: "Old Co Inc" }, positions: [{ id: 7, name: "Chemist", location: "Antofagasta, Chile", locations: ["Antofagasta, Chile"], department: "R&D", business_unit: "Corporate", t_create: 1796774400, t_update: 1796774400, ats_job_id: "REQ-7", work_location_option: "hybrid", job_description: "" }] }),
    );
    const out = (await jobList.run({ company: "old", start: 0 }, ctx)) as Board;
    expect(calls[2]!.url).toBe("https://old.eightfold.ai/api/apply/v2/jobs?domain=old.com&start=0");
    expect(out.company.name).toBe("Old Co");
    expect(out.jobs[0]).toMatchObject({ id: "7", workplaceType: "hybrid", remote: false, team: "Corporate", postedAt: "2026-12-09T00:00:00.000Z", requisitionId: "REQ-7" });
  });
  test("a 429 the runtime's retries cannot pass is waited out, then the page is read", async () => {
    let refusals = 0;
    const { ctx } = eightfold((u) => (u.pathname === "/careers" ? html(PCSX_PAGE) : refusals++ < 4 ? json({}, 429) : json({ data: { count: 1, positions: [position(1)] } })));
    expect(((await jobList.run({ company: "acme", start: 0 }, ctx)) as Board).total).toBe(1);
  });
  test("a tenant with no careers site (404) is the user's input", async () => {
    const { ctx } = eightfold(() => new Response("not found", { status: 404, headers: { "content-type": "text/html" } }));
    expect((await failure(jobList.run({ company: "nope", start: 0 }, ctx))).kind).toBe("input");
  });
});

describe("job show", () => {
  test("a PCSX position with its description and apply link", async () => {
    const { ctx, calls } = eightfold((u) =>
      u.pathname === "/careers"
        ? html(PCSX_PAGE)
        : json({ data: { ...position(5), jobDescription: "<p>Build <b>chips</b></p>", efcustomTextTimeType: ["Full time"], positionUserActions: { applyAction: { applyUrl: "https://acme.example/apply/5" } } } }),
    );
    const out = (await jobShow.run({ company: "acme", id: "5" }, ctx)) as { job: Job };
    expect(calls[2]!.url).toBe("https://acme.eightfold.ai/api/pcsx/position_details?position_id=5&domain=acme.com&hl=en");
    expect(out.job).toMatchObject({ id: "5", descriptionText: "Build chips", applyUrl: "https://acme.example/apply/5", employmentType: "full-time" });
  });
  test("an id that is no number, or a job that is gone (404), is the user's input", async () => {
    const { ctx, calls } = eightfold((u) => (u.pathname === "/careers" ? html(PCSX_PAGE) : json({ message: "not found" }, 404)));
    expect((await failure(jobShow.run({ company: "acme", id: "../x" }, ctx))).kind).toBe("input");
    expect(calls).toEqual([]);
    expect((await failure(jobShow.run({ company: "acme", id: "99" }, ctx))).kind).toBe("input");
  });
});
