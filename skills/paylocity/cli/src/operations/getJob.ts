// From captures/job-show: a job's page, whose JSON-LD holds the JobPosting with its description. An id with no job
// redirects to /Recruiting/Jobs/JobNotFound (div.badjob).
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { jobPage } from "../lib/paylocity";

export default defineOperation({
  name: "GET /Recruiting/Jobs/Details/:id",
  effect: "read",
  rest: { method: "GET", path: "/Recruiting/Jobs/Details/:id" },
  html: { fields: { data: { css: 'script[type="application/ld+json"]', json: true }, gone: "div.badjob" } },
  variables: z.object({ id: z.string().regex(/^\d+$/) }),
  response: jobPage,
  needs: {
    id: { from: "GET /recruiting/jobs/All/:company", pick: (r) => (r.data?.Jobs[0] ? String(r.data.Jobs[0].JobId) : undefined) },
  },
});
