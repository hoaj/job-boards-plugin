// The plugin-local runtime changes Personio needs, through the real Client with a fake fetch (no request reaches Personio):
// rest.host sends to the company's own host with the plugin's user-agent, xml parses the feed, a 404 is the user's input.
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import site from "../src/site";
import jobList from "../src/commands/job-list";
import getFeed from "../src/operations/getFeed";
import { withBrowserHeaders } from "../src/runtime/browser-headers";
import { buildRequest, Client } from "../src/runtime/call";
import type { CommandCtx } from "../src/runtime/command";
import type { Board } from "../src/lib/job";
import { parseXml } from "../src/runtime/xml";
import { clearRobots } from "../src/lib/robots";
import { failure, fakeFetch, makeDeps, tempHome } from "./helpers";

const CHROME = "Mozilla/5.0 (Macintosh) Chrome/999.0.0.0 Safari/537.36";
const xml = (body: string, status = 200) => new Response(body, { status, headers: { "content-type": "text/xml; charset=utf-8" } });
const FEED = `<?xml version="1.0" encoding="UTF-8"?>
<workzag-jobs>
  <position>
    <id>0042</id>
    <subcompany>Acme GmbH</subcompany>
    <office>Munich</office>
    <name>Engineer &amp; Co</name>
    <employmentType>permanent</employmentType>
    <schedule>full-time</schedule>
    <createdAt>2026-12-03T10:48:46+00:00</createdAt>
    <jobDescriptions>
      <jobDescription><name>Role</name><value><![CDATA[<p>Build <b>things</b> & more</p>]]></value></jobDescription>
    </jobDescriptions>
  </position>
</workzag-jobs>`;

let home = tempHome();
beforeEach(clearRobots);
afterEach(() => {
  home.cleanup();
  home = tempHome();
});

/** The Client as main.ts builds it, its fetch behind withBrowserHeaders as in a real run. */
function personio(answer: (url: string) => Response) {
  const fake = fakeFetch((r) => answer(r.url));
  const send = withBrowserHeaders(fake.fetch as never, { userAgent: () => CHROME, acceptLanguage: () => "en" });
  const c = new Client(site, makeDeps(send as never, home.dir).deps);
  const ctx: CommandCtx = { call: c.call, session: { ids: {} }, note: () => {} };
  return { c, ctx, calls: fake.calls };
}

describe("rest.host", () => {
  test("the feed is read from <company>.jobs.personio.de with the plugin's user-agent, not a Chrome one", async () => {
    const { ctx, calls } = personio(() => xml(FEED));
    const out = (await jobList.run({ company: "https://acme.jobs.personio.com/job/1", details: true }, ctx)) as Board;
    expect(calls.map((r) => r.url)).toEqual(["https://acme.jobs.personio.de/robots.txt", "https://acme.jobs.personio.de/xml"]);
    expect(calls[0]!.headers["user-agent"]).toBe(site.headers!["user-agent"]!);
    expect(calls[1]!.headers["accept"]).toBe("application/xml,text/xml");
    expect(out.jobs[0]).toMatchObject({ id: "0042", title: "Engineer & Co", descriptionHtml: "<h3>Role</h3><p>Build <b>things</b> & more</p>" });
  });
  test("a host off jobs.personio.de, or a slug with a dot or slash, never reaches fetch", () => {
    expect(() => buildRequest({ ...getFeed, rest: { ...getFeed.rest!, host: () => "evil.example.com" } }, { company: "acme" }, { origin: site.origin, headers: {}, tenantDomain: "jobs.personio.de" })).toThrow(/off jobs\.personio\.de/);
    expect(getFeed.variables.safeParse({ company: "acme.evil" }).success).toBe(false);
    expect(getFeed.variables.safeParse({ company: "acme/x" }).success).toBe(false);
  });
});

describe("xml", () => {
  test("CDATA is text, ids keep their zeros, listed tags are always lists", () => {
    const one = parseXml(FEED, ["workzag-jobs.position"]) as any;
    expect(Array.isArray(one["workzag-jobs"].position)).toBe(true);
    expect(one["workzag-jobs"].position[0].id).toBe("0042");
    expect(parseXml("<html><body>gone</body>", [])).toBeUndefined();
    expect(parseXml('{"jobs":[]}', [])).toBeUndefined();
  });
  test("an answer that is no XML, or XML of another shape, is Drift", async () => {
    const html = personio(() => new Response("<!doctype html><p>moved", { headers: { "content-type": "text/html" } }));
    expect((await failure(html.c.call(getFeed, { company: "acme" }))).kind).toBe("drift");
    const other = personio(() => xml("<jobs><job><id>1</id></job></jobs>"));
    expect((await failure(other.c.call(getFeed, { company: "acme" }))).kind).toBe("drift");
  });
});

describe("errors", () => {
  test("a company with no Personio board (404) is the user's input (exit 2), not Drift", async () => {
    const { ctx } = personio(() => new Response("Not Found", { status: 404, headers: { "content-type": "text/html" } }));
    const f = await failure(jobList.run({ company: "nope", details: false }, ctx));
    expect(f.kind).toBe("input");
    expect(f.message).toContain('"nope"');
  });
});
