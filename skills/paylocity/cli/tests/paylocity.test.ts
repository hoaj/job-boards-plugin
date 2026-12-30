// Paylocity Recruiting's public pages, from minimal made-up answers through the real Client with a fake fetch (no request leaves the test).
import { afterEach, describe, expect, test } from "bun:test";
import site from "../src/site";
import jobList from "../src/commands/job-list";
import jobShow from "../src/commands/job-show";
import { slugOf } from "../src/lib/paylocity";
import { withBrowserHeaders } from "../src/runtime/browser-headers";
import { Client } from "../src/runtime/call";
import type { CommandCtx } from "../src/runtime/command";
import type { Board } from "../src/lib/job";
import { failure, fakeFetch, makeDeps, tempHome } from "./helpers";

const CHROME = "Mozilla/5.0 (Macintosh) Chrome/999.0.0.0 Safari/537.36";
const respond = (body: string, type: string, status = 200) => new Response(body, { status, headers: { "content-type": type } });

let home = tempHome();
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

const ID = "00000000-1111-2222-3333-444444444444";
const listPage = `<!doctype html><html><body><script>var a = 1;</script><script>window.pageData = ${JSON.stringify({
  ModuleTitle: "Acme",
  Jobs: [
    { JobId: 5, JobTitle: "Store Manager", LocationName: "Austin, TX", PublishedDate: "2026-09-16T10:47:26-05:00", IsInternal: false, HiringDepartment: "Retail", IsRemote: false, JobLocation: { City: "Austin", State: "TX", Country: "USA" } },
    { JobId: 6, JobTitle: "Internal only", IsInternal: true },
  ],
})};</script></body></html>`;
const jobHtml = `<!doctype html><html><body><script type="application/ld+json">${JSON.stringify({
  title: "Store Manager",
  datePosted: "2026-09-16T15:47:29-05:00",
  hiringOrganization: { name: "Acme" },
  jobLocation: { address: { addressLocality: "Austin", addressRegion: "AL", addressCountry: "US" } },
  description: "<p>Run it</p>",
})}</script></body></html>`;
const gonePage = '<!doctype html><html><body><div class="badjob"><h3>Not there</h3></div></body></html>';

test("slugOf", () => {
  expect(slugOf(`https://recruiting.paylocity.com/Recruiting/Jobs/All/${ID.toUpperCase()}/Acme`)).toBe(ID);
});

describe("job list and job show", () => {
  test("reads window.pageData; internal jobs are left out", async () => {
    const { ctx, calls } = client(() => respond(listPage, "text/html"));
    const out = (await jobList.run({ company: ID }, ctx)) as Board;
    expect(calls.map((r) => r.url)).toEqual([`https://recruiting.paylocity.com/recruiting/jobs/All/${ID}`]);
    expect(out.company.name).toBe("Acme");
    expect(out.total).toBe(1);
    expect(out.jobs[0]).toMatchObject({ id: "5", url: "https://recruiting.paylocity.com/Recruiting/Jobs/Details/5", location: "Austin, TX", country: "USA", department: "Retail", remote: false, descriptionHtml: null });
  });
  test("a job's page gives its description", async () => {
    const { ctx } = client(() => respond(jobHtml, "text/html"));
    const out = (await jobShow.run({ company: ID, id: "5" }, ctx)) as { job: { descriptionText: string; location: string }; company: { name: string } };
    expect(out.company.name).toBe("Acme");
    expect(out.job).toMatchObject({ descriptionText: "Run it", location: "Austin, AL" });
  });
  test("the not-found block is input, a page without either is Drift, a bad id never reaches fetch", async () => {
    const gone = client(() => respond(gonePage, "text/html"));
    expect((await failure(jobList.run({ company: ID }, gone.ctx))).kind).toBe("input");
    expect((await failure(jobShow.run({ company: ID, id: "1" }, gone.ctx))).kind).toBe("input");
    const changed = client(() => respond("<!doctype html><html><body>new</body></html>", "text/html"));
    expect((await failure(jobList.run({ company: ID }, changed.ctx))).kind).toBe("drift");
    const none = client(() => respond(gonePage, "text/html"));
    expect((await failure(jobList.run({ company: "acme" }, none.ctx))).kind).toBe("input");
    expect(none.calls.length).toBe(0);
  });
});
