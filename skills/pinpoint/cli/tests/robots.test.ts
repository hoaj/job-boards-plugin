// robots.txt of a company's host (lib/robots.ts): the rules read from it, and the real Client refusing a disallowed path
// before it is requested (a fake fetch: no request reaches Pinpoint).
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import site from "../src/site";
import jobList from "../src/commands/job-list";
import { Client } from "../src/runtime/call";
import type { CommandCtx } from "../src/runtime/command";
import { allowed, assertRobots, clearRobots, parseRobots } from "../src/lib/robots";
import { failure, fakeFetch, makeDeps, tempHome } from "./helpers";

const ok = (text: string, path: string) => allowed(parseRobots(text), path);

describe("parseRobots and allowed", () => {
  test("no file, no group or an empty Disallow allows everything", () => {
    expect(ok("", "/a")).toBe(true);
    expect(ok("<html>not a robots file</html>", "/a")).toBe(true);
    expect(ok("User-agent: other\nDisallow: /", "/a")).toBe(true);
    expect(ok("User-agent: *\nDisallow:", "/a")).toBe(true);
  });
  test("the longest matching pattern decides, Allow on a tie", () => {
    const text = "User-agent: *\r\nDisallow: / # all\r\nAllow: /careers\r\nAllow: /api/pcsx";
    expect(ok(text, "/careers")).toBe(true);
    expect(ok(text, "/api/pcsx/search?start=0")).toBe(true);
    expect(ok(text, "/jobs")).toBe(false);
    expect(ok("User-agent: *\nDisallow: /a\nAllow: /a", "/a")).toBe(true);
  });
  test("* is any run of characters, $ the end of the path and query", () => {
    const rule = (pattern: string) => `User-agent: *\nDisallow: ${pattern}`;
    expect(ok(rule("/*?"), "/jobs.rss?per_page=5")).toBe(false);
    expect(ok(rule("/*?"), "/jobs.rss")).toBe(true);
    expect(ok(rule("/*.json$"), "/postings.json")).toBe(false);
    expect(ok(rule("/*.json$"), "/postings.json?a=1")).toBe(true);
    expect(ok(rule("/json$"), "/json")).toBe(false);
    expect(ok(rule("/json$"), "/json/x")).toBe(true);
    expect(ok(rule("/a*a$"), "/a")).toBe(true);
  });
  test("a group naming the CLI wins over *; lines of one group share its rules", () => {
    const text = "User-agent: *\nDisallow: /\n\nUser-agent: other\nUser-agent: Job-Boards-Plugin\nDisallow: /x";
    expect(ok(text, "/y")).toBe(true);
    expect(ok(text, "/x")).toBe(false);
  });
});

describe("the Client", () => {
  let home = tempHome();
  beforeEach(() => clearRobots());
  afterEach(() => {
    clearRobots();
    home.cleanup();
    home = tempHome();
  });

  function pinpoint(robots: () => Response) {
    const fake = fakeFetch((r) => (r.url.endsWith("/robots.txt") ? robots() : new Response('{"data":[]}', { headers: { "content-type": "application/json" } })));
    const c = new Client(site, makeDeps(fake.fetch as never, home.dir).deps);
    const ctx: CommandCtx = { call: c.call, session: { ids: {} }, note: () => {} };
    return { run: (company: string) => jobList.run({ company, details: false }, ctx), calls: fake.calls };
  }

  test("a disallowed path is the user's input and is not requested", async () => {
    const { run, calls } = pinpoint(() => new Response("User-agent: *\nDisallow: /postings.json"));
    const e = await failure(run("acme"));
    expect(e.kind).toBe("input");
    expect(e.message).toBe("robots.txt of acme.pinpointhq.com disallows /postings.json");
    expect(calls.map((r) => r.url)).toEqual(["https://acme.pinpointhq.com/robots.txt"]);
  });
  test("robots.txt is read once a host, with the plugin's user-agent", async () => {
    const { run, calls } = pinpoint(() => new Response("User-agent: *\nDisallow: /admin"));
    await run("acme");
    await run("acme");
    await run("other");
    expect(calls.map((r) => r.url)).toEqual([
      "https://acme.pinpointhq.com/robots.txt",
      "https://acme.pinpointhq.com/postings.json",
      "https://acme.pinpointhq.com/postings.json",
      "https://other.pinpointhq.com/robots.txt",
      "https://other.pinpointhq.com/postings.json",
    ]);
    expect(calls[0]!.headers["user-agent"]).toBe(site.headers!["user-agent"]!);
  });
  test("an answer other than 200, or none, allows", async () => {
    await pinpoint(() => new Response("User-agent: *\nDisallow: /", { status: 404 })).run("acme");
    const { run, calls } = pinpoint(() => {
      throw new Error("ECONNRESET");
    });
    await run("other");
    expect(calls).toHaveLength(2);
  });
  test("a 5xx or no answer is noted, a 404 is not", async () => {
    const notes: string[] = [];
    const read = (answer: () => Response) => assertRobots((async () => answer()) as never, `https://h${notes.length}.pinpointhq.com/postings.json`, (m) => notes.push(m));
    await read(() => new Response("", { status: 503 }));
    await read(() => {
      throw new Error("ECONNRESET");
    });
    await read(() => new Response("", { status: 404 }));
    expect(notes).toEqual([
      "robots.txt of h0.pinpointhq.com could not be read (HTTP 503); going on as if it allows",
      "robots.txt of h1.pinpointhq.com could not be read (no answer); going on as if it allows",
    ]);
  });
  test("a redirect off the site keeps the plugin's user-agent", async () => {
    const fake = fakeFetch((r) =>
      r.url === "https://acme.pinpointhq.com/robots.txt"
        ? new Response(null, { status: 301, headers: { location: "https://careers.example/robots.txt" } })
        : r.url.endsWith("/robots.txt")
          ? new Response("User-agent: *\nDisallow: /postings.json")
          : new Response('{"data":[]}', { headers: { "content-type": "application/json" } }),
    );
    const c = new Client(site, makeDeps(fake.fetch as never, home.dir).deps);
    const ctx: CommandCtx = { call: c.call, session: { ids: {} }, note: () => {} };
    expect((await failure(jobList.run({ company: "acme", details: false }, ctx))).kind).toBe("input");
    expect(fake.calls[1]!.url).toBe("https://careers.example/robots.txt");
    expect(fake.calls[1]!.headers["user-agent"]).toBe(site.headers!["user-agent"]!);
  });
});
