// From captures/job-list/GET-v0-postings-id.shape.json and captures/job-list-eu/ (api.eu.lever.co): Lever's public postings
// API, which its hosted job pages and embeds read. Both hosts ask for 1 s between calls (robots.txt Crawl-delay: 1).
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { hostOf, postings } from "../lib/lever";

export default defineOperation({
  name: "GET /v0/postings/:company",
  effect: "read",
  rest: { method: "GET", path: "/v0/postings/:company", query: () => ({ mode: "json" }), host: (v) => hostOf(v.region) },
  variables: z.object({
    company: z.string().min(1).max(100).regex(/^[A-Za-z0-9][A-Za-z0-9_.-]*$/, "a Lever company slug has only letters, digits, ., - and _"),
    region: z.enum(["us", "eu"]).optional(),
  }),
  response: postings,
  // Lever's demo account, on the US host.
  needs: { company: { value: "leverdemo" }, region: { value: "us" } },
});
