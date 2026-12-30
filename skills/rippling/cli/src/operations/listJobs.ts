// From captures/job-list/GET-platform-api-ats-v1-board-id-jobs.shape.json: a company's job board, one row per job and place.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { jobs } from "../lib/rippling";

export default defineOperation({
  name: "GET /platform/api/ats/v1/board/:company/jobs",
  effect: "read",
  rest: { method: "GET", path: "/platform/api/ats/v1/board/:company/jobs" },
  variables: z.object({ company: z.string().min(1).max(100).regex(/^[a-z0-9][a-z0-9-]*$/, "a board slug has only lowercase letters, digits and dashes") }),
  response: jobs,
  // Rippling's own board, open all year.
  needs: { company: { value: "rippling" } },
});
