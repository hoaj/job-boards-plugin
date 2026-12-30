// The plugin-local rest.host for Recruitee, through the real Client with a fake fetch (no request reaches Recruitee): the
// company's own host with the plugin's user-agent; a 404 and the 403 "Public API disabled" are the user's input, not Drift.
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import site from "../src/site";
import jobList from "../src/commands/job-list";
import { withBrowserHeaders } from "../src/runtime/browser-headers";
import { Client } from "../src/runtime/call";
import type { CommandCtx } from "../src/runtime/command";
import type { Board } from "../src/lib/job";
import { clearRobots } from "../src/lib/robots";
import { failure, fakeFetch, json, makeDeps, tempHome } from "./helpers";

const CHROME = "Mozilla/5.0 (Macintosh) Chrome/999.0.0.0 Safari/537.36";

let home = tempHome();
beforeEach(clearRobots);
afterEach(() => {
  home.cleanup();
  home = tempHome();
});

function recruitee(answer: (url: string) => Response) {
  const fake = fakeFetch((r) => (r.url.endsWith("/robots.txt") ? new Response(null, { status: 404 }) : answer(r.url)));
  const send = withBrowserHeaders(fake.fetch as never, { userAgent: () => CHROME, acceptLanguage: () => "en" });
  const c = new Client(site, makeDeps(send as never, home.dir).deps);
  const ctx: CommandCtx = { call: c.call, session: { ids: {} }, note: () => {} };
  return { ctx, calls: fake.calls };
}

test("a careers site link is read from <company>.recruitee.com with the plugin's user-agent", async () => {
  const { ctx, calls } = recruitee(() => json({ offers: [{ id: 1, title: "Engineer", careers_url: "https://acme.recruitee.com/o/engineer" }] }));
  const out = (await jobList.run({ company: "https://Acme.recruitee.com/o/engineer", details: false }, ctx)) as Board;
  expect(calls.map((r) => r.url)).toEqual(["https://acme.recruitee.com/robots.txt", "https://acme.recruitee.com/api/offers/"]);
  expect(calls[0]!.headers["user-agent"]).toBe(site.headers!["user-agent"]!);
  expect(out.total).toBe(1);
});

test("a renamed careers site (302 to another <company>.recruitee.com) is followed there, with the plugin's user-agent", async () => {
  const { ctx, calls } = recruitee((url) =>
    url.startsWith("https://old.") ? new Response(null, { status: 302, headers: { location: "https://new.recruitee.com/api/offers/" } }) : json({ offers: [] }),
  );
  await jobList.run({ company: "old", details: false }, ctx);
  expect(calls.map((r) => r.url)).toEqual([
    "https://old.recruitee.com/robots.txt",
    "https://old.recruitee.com/api/offers/",
    "https://new.recruitee.com/robots.txt",
    "https://new.recruitee.com/api/offers/",
  ]);
  expect(calls[3]!.headers["user-agent"]).toBe(site.headers!["user-agent"]!);
});

describe("errors", () => {
  test("a host that redirects off the company hosts (www, blog, a company's own domain) is the user's input, not Drift", async () => {
    for (const location of ["https://recruitee.com/blog", "https://careers.example.com/"]) {
      clearRobots();
      const { ctx, calls } = recruitee(() => new Response(null, { status: 301, headers: { location } }));
      const f = await failure(jobList.run({ company: "blog", details: false }, ctx));
      expect(f.kind).toBe("input");
      expect(calls).toHaveLength(2); // robots.txt, then the one request
    }
  });
  test("Recruitee's own app and auth hosts are refused before any request", async () => {
    const { ctx, calls } = recruitee(() => json({}));
    expect((await failure(jobList.run({ company: "https://app.recruitee.com", details: false }, ctx))).kind).toBe("input");
    expect(calls).toHaveLength(0);
  });
  test("a company with no Recruitee board (404) is the user's input (exit 2)", async () => {
    const { ctx } = recruitee(() => json({ error: "Not found" }, 404));
    expect((await failure(jobList.run({ company: "nope", details: false }, ctx))).kind).toBe("input");
  });
  test("a board whose public API is turned off (403) is the user's input (exit 2), not Drift auth", async () => {
    const { ctx } = recruitee(() => json({ error: ["Public API disabled"] }, 403));
    const f = await failure(jobList.run({ company: "closed", details: false }, ctx));
    expect(f.kind).toBe("input");
    expect(f.message).toContain("turned off Recruitee's public job list");
  });
});
