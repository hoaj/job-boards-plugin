// A company with no board on this ATS answers 404: the CLI makes that the user's input (exit 2), not Drift, so a typo or a
// closed board never files a Drift issue. Through the real Client with a fake fetch (no request reaches the site).
import { afterEach, expect, test } from "bun:test";
import site from "../src/site";
import jobList from "../src/commands/job-list";
import { Client } from "../src/runtime/call";
import type { CommandCtx } from "../src/runtime/command";
import { failure, fakeFetch, json, makeDeps, tempHome } from "./helpers";

let home = tempHome();
afterEach(() => {
  home.cleanup();
  home = tempHome();
});

test("a 404 is the user's input (exit 2), not Drift", async () => {
  const fake = fakeFetch(() => json({ status: 404, error: "Not found" }, 404));
  const c = new Client(site, makeDeps(fake.fetch as never, home.dir).deps);
  const ctx: CommandCtx = { call: c.call, session: { ids: {} }, note: () => {} };
  const f = await failure(jobList.run({ company: "nope", details: false }, ctx));
  expect(f.kind).toBe("input");
  expect(f.message).toContain('"nope"');
  expect(fake.calls).toHaveLength(1);
});
