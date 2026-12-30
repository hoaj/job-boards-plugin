// From captures/job-list: Teamtailor's RSS feed of a careers site's jobs, on the company's own <company>.teamtailor.com
// host (rest.host). The response schema is written from the feed's tags (lib/teamtailor.ts).
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { ARRAYS, feed, hostOf } from "../lib/teamtailor";

const slug = z
  .string()
  .max(127)
  .regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)?$/, "a Teamtailor company slug has only lowercase letters, digits and dashes, and at most one dot (name.na)");

export default defineOperation({
  name: "GET /jobs.rss",
  effect: "read",
  rest: { method: "GET", path: "/jobs.rss", host: (v) => hostOf(v.company), query: (v) => ({ per_page: v.perPage, offset: v.offset }) },
  xml: { arrays: ARRAYS },
  variables: z.object({ company: slug, perPage: z.string().regex(/^\d+$/), offset: z.string().regex(/^\d+$/).optional() }),
  response: feed,
  // Teamtailor's own careers site.
  needs: { company: { value: "career" }, perPage: { value: "5" } },
});
