// Teamtailor's public pages, from minimal made-up answers through the real Client with a fake fetch (no request leaves the test).
import { afterEach, describe, expect, test, beforeEach } from "bun:test";
import site from "../src/site";
import jobList from "../src/commands/job-list";
import getFeed from "../src/operations/getFeed";
import { slugOf, timing } from "../src/lib/teamtailor";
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

const item = (guid: string) => `<item><title>Store Manager</title><description>&lt;p&gt;Run the store&lt;/p&gt;</description>
<pubDate>Fri, 18 Dec 2026 09:13:51 +0100</pubDate><link>https://acme.teamtailor.com/jobs/${guid}</link><remoteStatus>hybrid</remoteStatus><guid>${guid}</guid>
<tt:locations><tt:location><tt:name>Head office</tt:name><tt:city>Helsinki</tt:city><tt:country>Finland</tt:country></tt:location></tt:locations>
<tt:department>Retail</tt:department><tt:division/></item>`;
const rss = (items: string) => `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:tt="https://teamtailor.com/locations"><channel><title>Acme</title>${items}</channel></rss>`;

test("slugOf", () => {
  expect(slugOf("Acme")).toBe("acme");
  expect(slugOf("https://acme.na.teamtailor.com/jobs")).toBe("acme.na");
  expect(getFeed.variables.safeParse({ company: "acme.evil.com", perPage: "1" }).success).toBe(false);
});

describe("job list", () => {
  test("reads the RSS feed and maps it", async () => {
    timing.pauseMs = 0;
    const { ctx, calls } = client(() => respond(rss(item("g1")), "application/rss+xml"));
    const out = (await jobList.run({ company: "acme", details: true }, ctx)) as Board;
    expect(calls.map((r) => r.url)).toEqual(["https://acme.teamtailor.com/robots.txt", "https://acme.teamtailor.com/jobs.rss?per_page=500"]);
    expect(out.company).toEqual({ slug: "acme", name: "Acme", url: "https://acme.teamtailor.com" });
    expect(out.jobs[0]).toMatchObject({ id: "g1", location: "Helsinki, Finland", country: "Finland", workplaceType: "hybrid", remote: false, department: "Retail", team: null, descriptionText: "Run the store", postedAt: "2026-12-18T08:13:51.000Z" });
    expect(((await jobList.run({ company: "acme", details: false }, ctx)) as Board).jobs[0]!.descriptionHtml).toBe(null);
  });
  test("a full page is followed by the next one; an empty feed is an empty board; a 404 is input", async () => {
    timing.pauseMs = 0;
    const many = rss(Array.from({ length: 500 }, (_, i) => item(`g${i}`)).join(""));
    const paged = client((url) => respond(url.includes("offset=500") ? rss(item("last")) : many, "application/rss+xml"));
    expect(((await jobList.run({ company: "acme", details: false }, paged.ctx)) as Board).total).toBe(501);
    const empty = client(() => respond(rss(""), "application/rss+xml"));
    expect(((await jobList.run({ company: "acme", details: false }, empty.ctx)) as Board).jobs).toEqual([]);
    const gone = client(() => respond("", "text/html", 404));
    expect((await failure(jobList.run({ company: "nope", details: false }, gone.ctx))).kind).toBe("input");
  });
});

test("a careers site that redirects to another host is input, not Drift", async () => {
  const moved = client(() => new Response(null, { status: 301, headers: { location: "https://jobs.example.test/" } }));
  expect((await failure(jobList.run({ company: "moved", details: false }, moved.ctx))).kind).toBe("input");
});
