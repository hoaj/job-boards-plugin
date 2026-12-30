// Pinpoint's feed through the real Client with a fake fetch (no request reaches Pinpoint): rest.host sends to the
// company's own <company>.pinpointhq.com with the plugin's user-agent, the posting is mapped into Job, a 404 is input.
import { afterEach, describe, expect, test, beforeEach } from "bun:test";
import site from "../src/site";
import jobList from "../src/commands/job-list";
import listPostings from "../src/operations/listPostings";
import { withBrowserHeaders } from "../src/runtime/browser-headers";
import { buildRequest, Client } from "../src/runtime/call";
import type { CommandCtx } from "../src/runtime/command";
import { clearRobots } from "../src/lib/robots";
import type { Board } from "../src/lib/job";
import { slugOf } from "../src/lib/pinpoint";
import { failure, fakeFetch, makeDeps, tempHome } from "./helpers";

const CHROME = "Mozilla/5.0 (Macintosh) Chrome/999.0.0.0 Safari/537.36";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8" } });
const POSTING = {
  id: "402914",
  title: "Sales Associate ",
  url: "https://acme.pinpointhq.com/en/postings/90f9",
  description: "<div>Help customers</div>",
  key_responsibilities: "<div>Sell</div>",
  key_responsibilities_header: "Who are you?",
  skills_knowledge_expertise: null,
  skills_knowledge_expertise_header: "Skills",
  benefits: "<div>Discounts</div>",
  benefits_header: "What's in it for you?",
  compensation: "$14.50 / hour",
  compensation_minimum: 14.5,
  compensation_maximum: 16,
  compensation_currency: "usd",
  compensation_frequency: "hour",
  compensation_visible: true,
  deadline_at: "2027-01-04T23:59:59+00:00",
  employment_type: "part_time",
  employment_type_text: "Part Time",
  workplace_type: "hybrid",
  job: { id: "1", requisition_id: "REQ-7", department: { id: "2", name: "Retail" }, division: null },
  location: { id: "3", name: "VA-Norfolk", city: "Norfolk", province: "Virginia" },
};

let home = tempHome();
beforeEach(clearRobots);
afterEach(() => {
  home.cleanup();
  home = tempHome();
});

function pinpoint(answer: (url: string) => Response) {
  const fake = fakeFetch((r) => answer(r.url));
  const send = withBrowserHeaders(fake.fetch as never, { userAgent: () => CHROME, acceptLanguage: () => "en" });
  const c = new Client(site, makeDeps(send as never, home.dir).deps);
  const ctx: CommandCtx = { call: c.call, session: { ids: {} }, note: () => {} };
  return { c, ctx, calls: fake.calls };
}

test("slugOf", () => {
  expect(slugOf("Acme")).toBe("acme");
  expect(slugOf("https://acme.pinpointhq.com/en/postings/90f9")).toBe("acme");
});

describe("job list", () => {
  test("reads <company>.pinpointhq.com/postings.json with the plugin's user-agent and maps it", async () => {
    const { ctx, calls } = pinpoint(() => json({ data: [POSTING] }));
    const out = (await jobList.run({ company: "https://acme.pinpointhq.com/en", details: true }, ctx)) as Board;
    expect(calls.map((r) => r.url)).toEqual(["https://acme.pinpointhq.com/robots.txt", "https://acme.pinpointhq.com/postings.json"]);
    expect(calls[0]!.headers["user-agent"]).toBe(site.headers!["user-agent"]!);
    expect(out.company).toEqual({ slug: "acme", name: null, url: "https://acme.pinpointhq.com" });
    expect(out.jobs[0]).toMatchObject({
      id: "402914",
      title: "Sales Associate",
      location: "VA-Norfolk",
      locations: ["VA-Norfolk", "Norfolk, Virginia"],
      remote: false,
      workplaceType: "hybrid",
      department: "Retail",
      employmentType: "part-time",
      salary: { min: 14.5, max: 16, currency: "USD", period: "hour", text: "$14.50 / hour" },
      applicationDeadline: "2027-01-04T23:59:59.000Z",
      requisitionId: "REQ-7",
      descriptionHtml: "<div>Help customers</div><h3>Who are you?</h3><div>Sell</div><h3>What's in it for you?</h3><div>Discounts</div>",
    });
    const hidden = (await jobList.run({ company: "acme", details: false }, pinpoint(() => json({ data: [{ ...POSTING, compensation_visible: false }] })).ctx)) as Board;
    expect(hidden.jobs[0]).toMatchObject({ salary: null, descriptionHtml: null });
  });
  test("a company with no Pinpoint site (404) is the user's input (exit 2), not Drift", async () => {
    const { ctx } = pinpoint(() => new Response("<!DOCTYPE html>", { status: 404, headers: { "content-type": "text/html" } }));
    const f = await failure(jobList.run({ company: "nope", details: false }, ctx));
    expect(f.kind).toBe("input");
  });
  test("a host off pinpointhq.com, or a slug with a dot or slash, never reaches fetch", () => {
    expect(() => buildRequest({ ...listPostings, rest: { ...listPostings.rest!, host: () => "evil.example.com" } }, { company: "acme" }, { origin: site.origin, headers: {}, tenantDomain: "pinpointhq.com" })).toThrow(/off pinpointhq\.com/);
    expect(listPostings.variables.safeParse({ company: "acme.evil" }).success).toBe(false);
    expect(listPostings.variables.safeParse({ company: "acme/x" }).success).toBe(false);
  });
});
