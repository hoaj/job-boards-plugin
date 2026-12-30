// From captures/job-show/GET-platform-api-ats-v1-board-id-jobs-id2.shape.json: one job on a company's board, with its
// description, employment type, date and pay ranges.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { job } from "../lib/rippling";

export default defineOperation({
  name: "GET /platform/api/ats/v1/board/:company/jobs/:id",
  effect: "read",
  rest: { method: "GET", path: "/platform/api/ats/v1/board/:company/jobs/:id" },
  variables: z.object({
    company: z.string().min(1).max(100).regex(/^[a-z0-9][a-z0-9-]*$/, "a board slug has only lowercase letters, digits and dashes"),
    id: z.string().regex(/^[0-9a-f-]{36}$/i, "a Rippling job id is a UUID"),
  }),
  response: job,
  needs: { company: { value: "rippling" }, id: { from: "GET /platform/api/ats/v1/board/:company/jobs", pick: (r) => r[0]?.uuid } },
});
