// From captures/job-list/GET-v1-boards-id-jobs.shape.json (pay_transparency) and captures/job-list-details/ (content=true):
// Greenhouse's public job board API, which the hosted boards and embeds read.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { board } from "../lib/greenhouse";

export default defineOperation({
  name: "GET /v1/boards/:company/jobs",
  effect: "read",
  rest: {
    method: "GET",
    path: "/v1/boards/:company/jobs",
    query: (v) => ({ pay_transparency: "true", content: v.details ? "true" : undefined }),
  },
  variables: z.object({
    company: z.string().min(1).max(100).regex(/^[A-Za-z0-9_-]+$/, "a Greenhouse board token has only letters, digits, - and _"),
    details: z.boolean().optional(),
  }),
  response: board,
  // Greenhouse's own board (about 300 KB with details), so the daily check reads descriptions, departments and offices too.
  needs: { company: { value: "greenhouse" }, details: { value: true } },
});
