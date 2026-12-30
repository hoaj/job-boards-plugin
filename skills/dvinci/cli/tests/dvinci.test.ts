// d.vinci's public pages, from minimal made-up answers through the real Client with a fake fetch (no request leaves the test).
import { afterEach, describe, expect, test, beforeEach } from "bun:test";
import site from "../src/site";
import jobList from "../src/commands/job-list";
import { slugOf } from "../src/lib/dvinci";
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
    id: 7,
    language: "de",
    position: "Store Manager",
    jobPublicationURL: "https://acme.dvinci-hr.com/de/jobs/7/store-manager",
    applicationFormURL: "https://acme.dvinci-hr.com/de/jobs/7/apply",
    introduction: "<p>Hello</p>",
    tasks: "<p>Run it</p>",
    jobOpening: {
      reference: "R-1",
      department: "Retail",
      locations: [{ name: "Berlin", country: { name: "Germany", isoA2: "DE" } }],
      workingTimes: [{ internalName: "FULL_TIME", name: "Full-time" }],
      createdDate: "2026-08-26T13:57:47.510Z",
      responsibleUser: { firstName: "Ada", lastName: "Example", email: "ada@example.test" },
    },
  },
]);

test("slugOf", () => {
  expect(slugOf("acme.dvinci-hr.com")).toBe("acme");
});

describe("job list", () => {
  test("reads the company's publications and leaves the contact person out", async () => {
    const { ctx, calls } = client(() => respond(FEED, "application/json"));
    const out = (await jobList.run({ company: "acme", details: true }, ctx)) as Board;
    expect(calls.map((r) => r.url)).toEqual(["https://acme.dvinci-hr.com/robots.txt", "https://acme.dvinci-hr.com/jobPublication/list.json"]);
    expect(out.jobs[0]).toMatchObject({ id: "7", country: "DE", location: "Berlin, Germany", employmentType: "full-time", requisitionId: "R-1", descriptionText: "Hello\n\nRun it" });
    expect(JSON.stringify(out)).not.toContain("ada@example.test");
  });
  test("a publication without a job page address takes the application form's", async () => {
    const [p] = JSON.parse(FEED) as Record<string, unknown>[];
    const { ctx } = client(() => respond(JSON.stringify([{ ...p, jobPublicationURL: null }]), "application/json"));
    const out = (await jobList.run({ company: "acme", details: false }, ctx)) as Board;
    expect(out.jobs[0]!.url).toBe("https://acme.dvinci-hr.com/de/jobs/7/apply");
  });
  test("a company with no careers site (its host does not resolve, or 404) is input", async () => {
    const dns = client(() => {
      throw Object.assign(new TypeError("fetch failed"), { code: "ENOTFOUND" });
    });
    expect((await failure(jobList.run({ company: "nope", details: false }, dns.ctx))).kind).toBe("input");
    const gone = client(() => respond("", "text/html", 404));
    expect((await failure(jobList.run({ company: "nope", details: false }, gone.ctx))).kind).toBe("input");
  });
});

test("a careers site that redirects to another host is input, not Drift", async () => {
  const moved = client(() => new Response(null, { status: 301, headers: { location: "https://jobs.example.test/" } }));
  expect((await failure(jobList.run({ company: "moved", details: false }, moved.ctx))).kind).toBe("input");
});
