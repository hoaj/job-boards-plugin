// Taleo's pages and job search through the real Client with a fake fetch (made-up answers, no request reaches Taleo).
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import site from "../src/site";
import jobList from "../src/commands/job-list";
import jobShow from "../src/commands/job-show";
import { companyOf, dateOf, descriptionOf, titleOf } from "../src/lib/taleo";
import { SECTIONS } from "../src/lib/sections";
import { timing } from "../src/lib/timing";
import { clearRobots } from "../src/lib/robots";
import { withBrowserHeaders } from "../src/runtime/browser-headers";
import { Client } from "../src/runtime/call";
import type { CommandCtx } from "../src/runtime/command";
import type { Board, Job } from "../src/lib/job";
import { failure, fakeFetch, makeDeps, tempHome } from "./helpers";

const CHROME = "Mozilla/5.0 (Macintosh) Chrome/999.0.0.0 Safari/537.36";
const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
const html = (body: string) => new Response(`<!DOCTYPE html><html><head><title>Job Search</title></head><body>${body}</body></html>`, { headers: { "content-type": "text/html" } });
const searchPage = (code: string) =>
  html(`<script>require = { config: { 'fs/FacetedSearchSettings': { portalNo: '101', urlCode: '${code}' } } };</script>
<table id="jobs"><thead><tr><th><span>Icons</span></th><th>Requisition Title</th><th>Location</th><th>Posting Date</th><th> Actions </th></tr></thead></table>`);
const row = (id: string) => ({ jobId: id, contestNo: `C${id}`, column: [`Job ${id}`, '["India-New Delhi"]', "Dec 30, 2026, 7:16:36 PM"], linkedColumn: 0, locationsColumns: [1] });
const search = (ids: string[], total: number) => json({ careerSectionUnAvailable: false, pagingData: { currentPageNo: 1, pageSize: 25, totalCount: total }, requisitionList: ids.map(row) });
const ids = (from: number, n: number) => Array.from({ length: n }, (_, i) => String(from + i));

let home = tempHome();
const pause = timing.pauseMs;
beforeEach(() => {
  clearRobots();
  timing.pauseMs = 0;
});
afterEach(() => {
  timing.pauseMs = pause;
  delete SECTIONS.acme;
  home.cleanup();
  home = tempHome();
});

function client(answer: (url: string, body: any) => Response) {
  const bodies: any[] = [];
  const fake = fakeFetch((r) => {
    if (r.url.endsWith("/robots.txt")) return new Response("", { status: 404 });
    const body = r.body as any;
    bodies.push(body);
    return answer(r.url, body);
  });
  const send = withBrowserHeaders(fake.fetch as never, { userAgent: () => CHROME, acceptLanguage: () => "en" });
  const c = new Client(site, makeDeps(send as never, home.dir).deps);
  const ctx: CommandCtx = { call: c.call, session: { ids: {} }, note: () => {} };
  return { ctx, calls: fake.calls, bodies };
}
type Listed = Board & { next: number | null };

test("companyOf takes a tenant, tenant:section or a careers link", () => {
  expect(companyOf("WHO")).toMatchObject({ tenant: "who", section: null, slug: "who" });
  expect(companyOf("who:ex")).toMatchObject({ tenant: "who", section: "ex", slug: "who:ex" });
  expect(companyOf("https://pruitthealth.taleo.net/careersection/2/jobsearch.ftl?lang=en")).toMatchObject({ slug: "pruitthealth:2" });
  expect(companyOf("https://who.taleo.net/careersection/jobsearch.ftl")).toMatchObject({ slug: "who" });
  expect(companyOf("who.taleo.net/careersection/ex")).toMatchObject({ slug: "who:ex" });
  expect(() => companyOf("who:..")).toThrow();
  expect(() => companyOf("https://example.com")).toThrow();
});

test("dateOf and descriptionOf", () => {
  expect(dateOf("Dec 3, 2026")).toBe("2026-12-03");
  expect(dateOf("12/Jan/2027, 11:59:00 PM")).toBe("2027-01-12");
  expect(dateOf("Ongoing")).toBeNull();
  const rich = "!*!" + encodeURIComponent('<p style="a\\: b">Run 50% of it</p>');
  expect(descriptionOf(["x", rich, rich, "y"].join("!|!"))).toBe('<p style="a: b">Run 50% of it</p>');
});

describe("job list", () => {
  test("every page of one section, with place, date and job number", async () => {
    const { ctx, calls, bodies } = client((url, body) => (url.includes("searchjobs") ? search(ids(body.pageNo === 1 ? 1 : 26, body.pageNo === 1 ? 25 : 5), 30) : searchPage("ex")));
    const out = (await jobList.run({ company: "acme:ex", start: 0 }, ctx)) as Listed;
    expect(out.total).toBe(30);
    expect(out.next).toBeNull();
    expect(out.jobs[0]).toMatchObject({ id: "1", title: "Job 1", location: "India-New Delhi", postedAt: "2026-12-30", requisitionId: "C1", url: "https://acme.taleo.net/careersection/ex/jobdetail.ftl?job=1&lang=en" });
    expect(calls.at(-1)!.url).toBe("https://acme.taleo.net/careersection/rest/jobboard/searchjobs?lang=en&portal=101");
    expect(calls.at(-1)!.headers.tz).toBe("GMT+00:00");
    expect(bodies.at(-1)!.pageNo).toBe(2);
  });
  test("an empty page does not end the list while the count says there are more", async () => {
    const { ctx } = client((url, body) => (url.includes("searchjobs") ? search(body.pageNo === 2 ? [] : [String(body.pageNo)], 60) : searchPage("ex")));
    const out = (await jobList.run({ company: "acme:ex", start: 0 }, ctx)) as Listed;
    expect(out.jobs.map((j) => j.id)).toEqual(["1", "3"]);
  });
  test("max stops at a whole page, next goes on from there", async () => {
    const answer = (url: string, body: any) => (url.includes("searchjobs") ? search(ids((body.pageNo - 1) * 25 + 1, 25), 100) : searchPage("ex"));
    const first = (await jobList.run({ company: "acme:ex", start: 0, max: 25 }, client(answer).ctx)) as Listed;
    expect(first).toMatchObject({ total: 25, next: 25 });
    const second = (await jobList.run({ company: "acme:ex", start: 25, max: 25 }, client(answer).ctx)) as Listed;
    expect(second.jobs[0]!.id).toBe("26");
    expect(second.next).toBe(50);
  });
  test("a bare tenant reads its known and default sections, each job once", async () => {
    SECTIONS.acme = ["faculty"];
    const { ctx } = client((url, body) => {
      if (url.includes("searchjobs")) return url.includes("portal=101") && body ? search(["1", "2"], 2) : search([], 0);
      return searchPage(url.includes("/faculty/") ? "faculty" : "staff");
    });
    const out = (await jobList.run({ company: "acme", start: 0 }, ctx)) as Listed;
    expect(out.jobs.map((j) => j.id)).toEqual(["1", "2"]);
    expect(out.company.slug).toBe("acme");
  });
  test("an unavailable section and a section moved off Taleo are the user's input", async () => {
    for (const answer of [
      () => new Response("<html><head><title>Career Section Unavailable</title></head><body></body></html>", { headers: { "content-type": "text/html" } }),
      () => new Response(null, { status: 302, headers: { location: "https://acme.example.com/jobs" } }),
    ]) {
      clearRobots();
      expect((await failure(jobList.run({ company: "acme:ex", start: 0 }, client(answer).ctx))).kind).toBe("input");
    }
  });
  test("a search that answers the unavailable page is the user's input", async () => {
    const { ctx } = client((url) => (url.includes("searchjobs") ? new Response("<html><head><title>Career Section Unavailable</title></head></html>", { headers: { "content-type": "text/html" } }) : searchPage("ex")));
    expect((await failure(jobList.run({ company: "acme:ex", start: 0 }, ctx))).kind).toBe("input");
  });
  test("a faceted search page without its portal number is Drift", async () => {
    const { ctx } = client(() => html("<script>require = { config: { 'fs/FacetedSearchSettings': {} } };</script>"));
    expect((await failure(jobList.run({ company: "acme:ex", start: 0 }, ctx))).kind).toBe("drift");
  });
});

describe("job show", () => {
  const rich = "!*!" + encodeURIComponent("<p>Do the work</p>");
  test("title and description", async () => {
    const { ctx, calls } = client(() =>
      new Response(`<html><head><title>Job Search</title><meta property="og:title" content="Nurse"></head><body><input type="hidden" id="initialHistory" value="a!|!${rich}!|!b"></body></html>`, { headers: { "content-type": "text/html" } }),
    );
    const out = (await jobShow.run({ company: "acme:ex", id: "7" }, ctx)) as { job: Job };
    expect(calls.at(-1)!.url).toBe("https://acme.taleo.net/careersection/ex/jobdetail.ftl?job=7&lang=en");
    expect(out.job).toMatchObject({ title: "Nurse", descriptionText: "Do the work" });
  });
  test("a bare tenant's section that moved away does not hide the job in another", async () => {
    SECTIONS.acme = ["faculty"];
    const { ctx } = client((url) => {
      if (url.includes("/faculty/")) return new Response(null, { status: 302, headers: { location: "https://acme.example.com/jobs" } });
      if (url.includes("jobdetail")) return new Response(`<html><head><meta property="og:title" content="Nurse"></head><body><input id="initialHistory" value="a!|!${rich}"></body></html>`, { headers: { "content-type": "text/html" } });
      return searchPage("staff");
    });
    const out = (await jobShow.run({ company: "acme", id: "7" }, ctx)) as { job: Job };
    expect(out.job.url).toBe("https://acme.taleo.net/careersection/staff/jobdetail.ftl?job=7&lang=en");
  });
  test("a job that is gone is the user's input; a bad id never reaches fetch", async () => {
    const { ctx, calls } = client(() => html('<div id="requisitionUnavailableInterface"></div>'));
    expect((await failure(jobShow.run({ company: "acme:ex", id: "7" }, ctx))).kind).toBe("input");
    const before = calls.length;
    expect((await failure(jobShow.run({ company: "acme:ex", id: "x" }, ctx))).kind).toBe("input");
    expect(calls).toHaveLength(before);
  });
});

describe("titleOf", () => {
  test("decodes the percent-encoded og:title of a job page", () => {
    expect(titleOf("PEIMS %26 Enrollment Clerk")).toBe("PEIMS & Enrollment Clerk");
    expect(titleOf(" Nurse %E2%80%93 Nights ")).toBe("Nurse \u2013 Nights");
  });
  test("keeps a title with a lone percent sign as written", () => {
    expect(titleOf("100% Remote Analyst")).toBe("100% Remote Analyst");
  });
});
