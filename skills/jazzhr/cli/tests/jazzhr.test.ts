// JazzHR's feed, from a minimal XML document through the real Client with a fake fetch (no request reaches JazzHR):
// the plugin's user-agent and accept header, XML with CDATA mapped into Job, a 404 is the user's input.
import { afterEach, describe, expect, test } from "bun:test";
import site from "../src/site";
import jobList from "../src/commands/job-list";
import getFeed from "../src/operations/getFeed";
import { withBrowserHeaders } from "../src/runtime/browser-headers";
import { Client } from "../src/runtime/call";
import type { CommandCtx } from "../src/runtime/command";
import type { Board } from "../src/lib/job";
import { slugOf } from "../src/lib/jazzhr";
import { failure, fakeFetch, makeDeps, tempHome } from "./helpers";

const CHROME = "Mozilla/5.0 (Macintosh) Chrome/999.0.0.0 Safari/537.36";
const xml = (body: string, status = 200) => new Response(body, { status, headers: { "content-type": "text/xml;charset=utf-8" } });
const FEED = `<?xml version="1.0" encoding="utf-8"?>
<jobs>
  <publisher>JazzHR</publisher>
  <company><![CDATA[Acme & Co]]></company>
  <job>
    <id><![CDATA[job_20261219025127_ABC]]></id>
    <internalcode><![CDATA[]]></internalcode>
    <status><![CDATA[Open]]></status>
    <title><![CDATA[Store Manager]]></title>
    <department><![CDATA[Retail]]></department>
    <url><![CDATA[https://acme.applytojob.com/apply/AbC123/Store-Manager]]></url>
    <city><![CDATA[Austin]]></city>
    <state><![CDATA[TX]]></state>
    <country><![CDATA[United States]]></country>
    <postalcode><![CDATA[73301]]></postalcode>
    <type><![CDATA[Part Time to Full Time]]></type>
    <experience><![CDATA[Mid Level]]></experience>
    <description><![CDATA[<p>Run the <b>store</b> &amp; more</p>]]></description>
  </job>
</jobs>`;

let home = tempHome();
afterEach(() => {
  home.cleanup();
  home = tempHome();
});

/** The Client as main.ts builds it, its fetch behind withBrowserHeaders as in a real run. */
function jazz(answer: (url: string) => Response) {
  const fake = fakeFetch((r) => answer(r.url));
  const send = withBrowserHeaders(fake.fetch as never, { userAgent: () => CHROME, acceptLanguage: () => "en" });
  const c = new Client(site, makeDeps(send as never, home.dir).deps);
  const ctx: CommandCtx = { call: c.call, session: { ids: {} }, note: () => {} };
  return { c, ctx, calls: fake.calls };
}

test("slugOf", () => {
  expect(slugOf("Acme")).toBe("acme");
  expect(slugOf("https://acme.applytojob.com/apply/AbC123/Store-Manager")).toBe("acme");
  expect(slugOf("acme.applytojob.com")).toBe("acme");
});

describe("job list", () => {
  test("reads the company's feed with the plugin's user-agent and maps it", async () => {
    const { ctx, calls } = jazz(() => xml(FEED));
    const out = (await jobList.run({ company: "https://acme.applytojob.com", details: true }, ctx)) as Board;
    expect(calls.map((r) => r.url)).toEqual(["https://app.jazz.co/feeds/export/jobs/acme"]);
    expect(calls[0]!.headers["user-agent"]).toBe(site.headers!["user-agent"]!);
    expect(calls[0]!.headers["accept"]).toBe("application/xml,text/xml");
    expect(out.company).toEqual({ slug: "acme", name: "Acme & Co", url: "https://acme.applytojob.com" });
    expect(out.jobs[0]).toMatchObject({
      id: "job_20261219025127_ABC",
      title: "Store Manager",
      url: "https://acme.applytojob.com/apply/AbC123/Store-Manager",
      location: "Austin, TX",
      country: "United States",
      department: "Retail",
      employmentType: "full-time",
      employmentTypeText: "Part Time to Full Time",
      requisitionId: null,
      descriptionHtml: "<p>Run the <b>store</b> &amp; more</p>",
      descriptionText: "Run the store & more",
    });
    const plain = (await jobList.run({ company: "acme", details: false }, ctx)) as Board;
    expect(plain.jobs[0]!.descriptionHtml).toBe(null);
  });
  test("a company with no open job is an empty board", async () => {
    const { ctx } = jazz(() => xml(`<?xml version="1.0"?><jobs><publisher>JazzHR</publisher><company><![CDATA[Acme]]></company></jobs>`));
    expect(((await jobList.run({ company: "acme", details: false }, ctx)) as Board).jobs).toEqual([]);
  });
  test("a company with no JazzHR board (404) is the user's input (exit 2), not Drift", async () => {
    const { ctx } = jazz(() => xml("", 404));
    const f = await failure(jobList.run({ company: "nope", details: false }, ctx));
    expect(f.kind).toBe("input");
    expect(f.message).toContain('"nope"');
  });
  test("an answer that is no XML is Drift; a slug with a dot or slash never reaches fetch", async () => {
    const html = jazz(() => new Response("<!doctype html><p>moved", { headers: { "content-type": "text/html" } }));
    expect((await failure(html.c.call(getFeed, { company: "acme" }))).kind).toBe("drift");
    expect(getFeed.variables.safeParse({ company: "acme.evil" }).success).toBe(false);
    expect(getFeed.variables.safeParse({ company: "acme/x" }).success).toBe(false);
  });
});
