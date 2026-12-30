// From captures/job-list-v2/GET-api-apply-v2-jobs.shape.json: an older (apply/v2) site's job list, 10 positions a page.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { hostLabel } from "../lib/job";
import { hostOf, v2Jobs } from "../lib/eightfold";

export default defineOperation({
  name: "GET /api/apply/v2/jobs",
  effect: "read",
  rest: { method: "GET", path: "/api/apply/v2/jobs", host: (v) => hostOf(v.company), query: (v) => ({ domain: v.domain, start: v.start }) },
  variables: z.object({ company: hostLabel, domain: z.string().min(1), start: z.string().regex(/^\d+$/) }),
  response: v2Jobs,
  // An older site (Albemarle's careers page has no code#pcsx-data).
  needs: { company: { value: "albemarle" }, domain: { value: "albemarle.com" }, start: { value: "0" } },
});
