// Breezy HR's public pages, from minimal made-up answers through the real Client with a fake fetch (no request leaves the test).
import { afterEach, describe, expect, test, beforeEach } from "bun:test";
import site from "../src/site";
import jobList from "../src/commands/job-list";
import { slugOf } from "../src/lib/breezy";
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

const FEED = JSON.stringify([
  {
    id: "a1",
    name: "Store Manager ",
    url: "https://acme.breezy.hr/p/a1-store-manager",
    published_date: "2026-11-06T20:29:39.991Z",
    type: { id: "fullTime", name: "Full-Time" },
    location: { name: "Austin, TX", country: { id: "US" }, is_remote: false },
    locations: [{ name: "Austin, TX" }, { name: "Dallas, TX" }],
    department: "Retail",
    salary: "$50k - $60k",
  },
]);

test("slugOf", () => {
  expect(slugOf("Acme")).toBe("acme");
  expect(slugOf("https://acme.breezy.hr/p/a1")).toBe("acme");
});

describe("job list", () => {
  test("reads the company's list on its own host and maps it", async () => {
    const { ctx, calls } = client(() => respond(FEED, "application/json"));
    const out = (await jobList.run({ company: "acme" }, ctx)) as Board;
    expect(calls.map((r) => r.url)).toEqual(["https://acme.breezy.hr/robots.txt", "https://acme.breezy.hr/json"]);
    expect(calls[0]!.headers["user-agent"]).toBe(site.headers!["user-agent"]!);
    expect(out.jobs[0]).toMatchObject({ id: "a1", title: "Store Manager", location: "Austin, TX", locations: ["Austin, TX", "Dallas, TX"], country: "US", remote: false, department: "Retail", employmentType: "full-time", salary: { text: "$50k - $60k" } });
  });
  test("a company with no Breezy site (404) is the user's input, not Drift", async () => {
    const { ctx } = client(() => respond("<p>not found", "text/html", 404));
    expect((await failure(jobList.run({ company: "nope" }, ctx))).kind).toBe("input");
  });
});

test("a careers site that redirects to another host is input, not Drift", async () => {
  const moved = client(() => new Response(null, { status: 301, headers: { location: "https://jobs.example.test/" } }));
  expect((await failure(jobList.run({ company: "moved" }, moved.ctx))).kind).toBe("input");
});
