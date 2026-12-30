// JOIN through the real Client with a fake fetch (no request reaches JOIN): a company page's inline JSON, paged 5 at a
// time, and a job page's, mapped into Job; a missing company or job is the user's input.
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import site from "../src/site";
import jobList from "../src/commands/job-list";
import jobShow from "../src/commands/job-show";
import { withBrowserHeaders } from "../src/runtime/browser-headers";
import { Client } from "../src/runtime/call";
import type { CommandCtx } from "../src/runtime/command";
import type { Board, Job } from "../src/lib/job";
import { slugOf, timing } from "../src/lib/join";
import { failure, fakeFetch, makeDeps, tempHome } from "./helpers";

const CHROME = "Mozilla/5.0 (Macintosh) Chrome/999.0.0.0 Safari/537.36";
const page = (pageData: unknown, status = 200) =>
  new Response(`<!DOCTYPE html><html><body><main>x</main><script type="application/json" id="island-page-data">${JSON.stringify({ pageData })}</script></body></html>`, {
    status,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
const item = (id: number) => ({ idParam: `${id + 1}-engineer`, id, remoteType: null, title: `Engineer ${id}`, workplaceType: "HYBRID", city: { cityName: "Berlin", countryName: "Germany" }, employmentType: { name: "Employee" }, category: { name: "IT" }, country: { iso3166: "DE" } });
const jobs = (ids: number[], pageCount: number) => ({ items: ids.map(item), pagination: { page: 1, pageCount, pageSize: 5, perPage: 5, total: 6 } });

let home = tempHome();
const saved = { ...timing };
beforeEach(() => (timing.pauseMs = 0));
afterEach(() => {
  Object.assign(timing, saved);
  home.cleanup();
  home = tempHome();
});

function join(answer: (url: URL) => Response) {
  const fake = fakeFetch((r) => answer(new URL(r.url)));
  const send = withBrowserHeaders(fake.fetch as never, { userAgent: () => CHROME, acceptLanguage: () => "en" });
  const c = new Client(site, makeDeps(send as never, home.dir).deps);
  const ctx: CommandCtx = { call: c.call, session: { ids: {} }, note: () => {} };
  return { ctx, calls: fake.calls };
}

test("slugOf", () => {
  expect(slugOf("Acme")).toBe("acme");
  expect(slugOf("https://join.com/companies/acme/123-engineer")).toBe("acme");
});

describe("job list", () => {
  test("every page of the company's inline JSON, each job once", async () => {
    const { ctx, calls } = join((u) =>
      u.searchParams.get("page") === "2" ? page({ company: null, jobs: jobs([5, 6], 2) }) : page({ company: { name: "Acme GmbH", domain: "acme" }, jobs: jobs([1, 2, 3, 4, 5], 2) }),
    );
    const out = (await jobList.run({ company: "https://join.com/companies/acme" }, ctx)) as Board;
    expect(calls.map((r) => r.url)).toEqual(["https://join.com/companies/acme", "https://join.com/companies/acme?page=2"]);
    expect(calls[0]!.headers["user-agent"]).toBe(site.headers!["user-agent"]!);
    expect(out.company).toEqual({ slug: "acme", name: "Acme GmbH", url: "https://join.com/companies/acme" });
    expect(out.total).toBe(6);
    expect(out.jobs[0]).toMatchObject({ id: "1", url: "https://join.com/companies/acme/2-engineer", location: "Berlin, Germany", country: "DE", workplaceType: "hybrid", remote: false, team: "IT" });
  });
  test("a company with no JOIN page (404) is the user's input", async () => {
    const { ctx } = join(() => new Response("<html>not found</html>", { status: 404, headers: { "content-type": "text/html" } }));
    expect((await failure(jobList.run({ company: "nope" }, ctx))).kind).toBe("input");
  });
});

describe("job show", () => {
  test("description, dates, language and pay in cents", async () => {
    const { ctx, calls } = join(() =>
      page({
        job: {
          ...item(7),
          createdAt: "2026-08-12T13:08:19.191Z",
          updatedAt: "2026-12-19T17:30:23.246Z",
          description: "<p>Build <b>things</b></p>",
          language: { iso6391: "de", locale: "de-de" },
          employmentType: { googleType: "FULL_TIME", name: "Angestellte/r" },
          salaryFrequency: "PER_YEAR",
          salaryAmountFrom: { amount: 6500000, currency: "EUR" },
          salaryAmountTo: { amount: 8000000, currency: "EUR" },
          company: { name: "Acme GmbH", domain: "acme" },
        },
      }),
    );
    const out = (await jobShow.run({ company: "acme", id: "7" }, ctx)) as { company: Board["company"]; job: Job };
    expect(calls[0]!.url).toBe("https://join.com/companies/acme/7");
    expect(out.company.name).toBe("Acme GmbH");
    expect(out.job).toMatchObject({ id: "7", employmentType: "full-time", salary: { min: 65000, max: 80000, currency: "EUR", period: "year", text: null }, postedAt: "2026-08-12T13:08:19.191Z", language: "de", descriptionText: "Build things" });
  });
  test("an id that is no number never reaches fetch; a job that is gone (404) is the user's input", async () => {
    const { ctx, calls } = join(() => new Response("<html>not found</html>", { status: 404, headers: { "content-type": "text/html" } }));
    expect((await failure(jobShow.run({ company: "acme", id: "x/../y" }, ctx))).kind).toBe("input");
    expect(calls).toEqual([]);
    expect((await failure(jobShow.run({ company: "acme", id: "99" }, ctx))).kind).toBe("input");
  });
});
