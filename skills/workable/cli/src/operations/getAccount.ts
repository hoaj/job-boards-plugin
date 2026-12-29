// From captures/job-list/GET-api-v1-widget-accounts-id.shape.json and captures/job-list-details/ (details=true): Workable's
// public jobs widget API, which company career pages embed.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { account } from "../lib/workable";

export default defineOperation({
  name: "GET /api/v1/widget/accounts/:company",
  effect: "read",
  rest: { method: "GET", path: "/api/v1/widget/accounts/:company", query: (v) => ({ details: v.details ? "true" : undefined }) },
  variables: z.object({
    company: z.string().min(1).max(100).regex(/^[A-Za-z0-9_-]+$/, "a Workable company slug has only letters, digits, - and _"),
    details: z.boolean().optional(),
  }),
  response: account,
  // Hugging Face's board (about 50 KB with descriptions).
  needs: { company: { value: "huggingface" }, details: { value: true } },
});
