// Zoho Recruit's public pages, from minimal made-up answers through the real Client with a fake fetch (no request leaves the test).
import { afterEach, describe, expect, test, beforeEach } from "bun:test";
import site from "../src/site";
import jobList from "../src/commands/job-list";
import { slugOf } from "../src/lib/zoho";
import { withBrowserHeaders } from "../src/runtime/browser-headers";
import { Client } from "../src/runtime/call";
import type { CommandCtx } from "../src/runtime/command";
import { clearRobots } from "../src/lib/robots";
import type { Board } from "../src/lib/job";
import { failure, fakeFetch, makeDeps, tempHome } from "./helpers";

const CHROME = "Mozilla/5.0 (Macintosh) Chrome/999.0.0.0 Safari/537.36";
const respond = (body: string, type: string, status = 200) => new Response(body, { status, headers: { "content-type": type } });

let home = tempHome();
beforeEach(clearRobots);
afterEach(() => {
  home.cleanup();
  home = tempHome();
});

/** The Client as main.ts builds it, its fetch behind withBrowserHeaders as in a real run. */
function client(answer: (url: string) => Response) {
  const fake = fakeFetch((r) => answer(r.url));
  const send = withBrowserHeaders(fake.fetch as never, { userAgent: () => CHROME, acceptLanguage: () => "en" });
  const c = new Client(site, makeDeps(send as never, home.dir).deps);
  const ctx: CommandCtx = { call: c.call, session: { ids: {} }, note: () => {} };
  return { c, ctx, calls: fake.calls };
}

const attr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
const careers = (jobs: unknown) => `<!doctype html><html><body><input type="hidden" id="jobs" value="${attr(JSON.stringify(jobs))}"></body></html>`;
const OPENINGS = [
  { id: "1", Posting_Title: "Store Manager", City: "Austin", State: "TX", Country: "United States", Remote_Job: false, Job_Type: "Full time", Date_Opened: "2026-12-09", Job_Description: "<p>Run it</p>", Publish: true },
  { id: "2", Posting_Title: "Hidden", Publish: false },
];

test("slugOf", () => {
  expect(slugOf("https://acme.zohorecruit.com/jobs/Careers/1")).toBe("acme");
});

describe("job list", () => {
  test("reads the jobs JSON off the careers page; unpublished openings are left out", async () => {
    const { ctx, calls } = client(() => respond(careers(OPENINGS), "text/html"));
    const out = (await jobList.run({ company: "acme", details: true }, ctx)) as Board;
    expect(calls.map((r) => r.url)).toEqual(["https://acme.zohorecruit.com/robots.txt", "https://acme.zohorecruit.com/jobs/Careers"]);
    expect(out.total).toBe(1);
    expect(out.jobs[0]).toMatchObject({ id: "1", url: "https://acme.zohorecruit.com/jobs/Careers/1", location: "Austin, TX, United States", employmentType: "full-time", postedAt: "2026-12-09", descriptionText: "Run it" });
  });
  test("an address with no careers site is input; jobs JSON that no longer parses, or a page without either, is Drift", async () => {
    const none = client(() => respond('<!doctype html><html><body><div class="cl-error-block">Sorry</div></body></html>', "text/html"));
    expect((await failure(jobList.run({ company: "nope", details: false }, none.ctx))).kind).toBe("input");
    const broken = client(() => respond('<!doctype html><html><body><input id="jobs" value="[{"></body></html>', "text/html"));
    expect((await failure(jobList.run({ company: "acme", details: false }, broken.ctx))).kind).toBe("drift");
    const changed = client(() => respond("<!doctype html><html><body><p>new layout</p></body></html>", "text/html"));
    expect((await failure(jobList.run({ company: "acme", details: false }, changed.ctx))).kind).toBe("drift");
  });
});

test("a careers site that redirects to another host is input, not Drift", async () => {
  const moved = client(() => new Response(null, { status: 301, headers: { location: "https://jobs.example.test/" } }));
  expect((await failure(jobList.run({ company: "moved", details: false }, moved.ctx))).kind).toBe("input");
});
