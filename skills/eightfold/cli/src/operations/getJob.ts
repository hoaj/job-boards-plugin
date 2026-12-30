// From captures/job-show-v2/GET-api-apply-v2-jobs-id.shape.json: one position on an older (apply/v2) site, with its description.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { hostLabel } from "../lib/job";
import { hostOf, v2Job } from "../lib/eightfold";

export default defineOperation({
  name: "GET /api/apply/v2/jobs/:id",
  effect: "read",
  rest: { method: "GET", path: "/api/apply/v2/jobs/:id", host: (v) => hostOf(v.company), query: (v) => ({ domain: v.domain }) },
  variables: z.object({ company: hostLabel, domain: z.string().min(1), id: z.string().regex(/^\d+$/) }),
  response: v2Job,
  needs: { company: { value: "albemarle" }, domain: { value: "albemarle.com" }, id: { from: "GET /api/apply/v2/jobs", pick: (r) => r.positions[0]?.id } },
});
