// The plugin-local rest.host and tenantDomain for Lever, through the real Client with a fake fetch (no request reaches
// Lever): an EU board is read from api.eu.lever.co with the plugin's user-agent, hosts off lever.co are refused, a 404 is input.
import { afterEach, describe, expect, test } from "bun:test";
import site from "../src/site";
import jobList from "../src/commands/job-list";
import listPostings from "../src/operations/listPostings";
import { withBrowserHeaders } from "../src/runtime/browser-headers";
import { buildRequest, Client } from "../src/runtime/call";
import type { CommandCtx } from "../src/runtime/command";
import type { Board } from "../src/lib/job";
import { failure, fakeFetch, json, makeDeps, tempHome } from "./helpers";

const CHROME = "Mozilla/5.0 (Macintosh) Chrome/999.0.0.0 Safari/537.36";
const POSTING = { id: "p1", text: "Engineer", hostedUrl: "https://jobs.eu.lever.co/acme/p1", categories: { location: "Paris" }, createdAt: 1767225600000 };

let home = tempHome();
afterEach(() => {
  home.cleanup();
  home = tempHome();
});

function lever(answer: () => Response) {
  const fake = fakeFetch(() => answer());
  const send = withBrowserHeaders(fake.fetch as never, { userAgent: () => CHROME, acceptLanguage: () => "en" });
  const c = new Client(site, makeDeps(send as never, home.dir).deps);
  const ctx: CommandCtx = { call: c.call, session: { ids: {} }, note: () => {} };
  return { ctx, calls: fake.calls };
}

describe("rest.host", () => {
  test("a jobs.eu.lever.co link is read from api.eu.lever.co with the plugin's user-agent", async () => {
    const { ctx, calls } = lever(() => json([POSTING]));
    const out = (await jobList.run({ company: "https://jobs.eu.lever.co/acme", details: false }, ctx)) as Board;
    expect(calls.map((r) => r.url)).toEqual(["https://api.eu.lever.co/v0/postings/acme?mode=json"]);
    expect(calls[0]!.headers["user-agent"]).toBe(site.headers!["user-agent"]!);
    expect(out.company.url).toBe("https://jobs.eu.lever.co/acme");
  });
  test("the US host by default", async () => {
    const { ctx, calls } = lever(() => json([]));
    await jobList.run({ company: "acme", details: false }, ctx);
    expect(calls.map((r) => r.url)).toEqual(["https://api.lever.co/v0/postings/acme?mode=json"]);
  });
  test("a host off lever.co is refused before any request", () => {
    const off = { ...listPostings, rest: { ...listPostings.rest!, host: () => "api.lever.co.evil.example" } };
    expect(() => buildRequest(off, { company: "acme" }, { origin: site.origin, headers: {}, tenantDomain: "lever.co" })).toThrow(/off lever\.co/);
    expect(listPostings.variables.safeParse({ company: "../x" }).success).toBe(false);
  });
});

describe("errors", () => {
  test("a company with no Lever board (404) is the user's input (exit 2), not Drift", async () => {
    const { ctx } = lever(() => json({ ok: false, error: "Document not found" }, 404));
    const f = await failure(jobList.run({ company: "nope", region: "eu", details: false }, ctx));
    expect(f.kind).toBe("input");
    expect(f.message).toContain('Lever EU has no public job board "nope"');
  });
});
