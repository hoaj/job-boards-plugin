// From captures/job-show/GET-companies-id-id2.shape.json: a job page (/companies/<company>/<id> redirects to its full
// address), whose inline JSON holds the job with its description.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { jobPage } from "../lib/join";

export default defineOperation({
  name: "GET /companies/:company/:id",
  effect: "read",
  rest: { method: "GET", path: "/companies/:company/:id" },
  html: { fields: { data: { css: "script#island-page-data", json: true } } },
  variables: z.object({ company: z.string().min(1).max(100).regex(/^[a-z0-9][a-z0-9._-]*$/), id: z.string().regex(/^\d+$/) }),
  response: jobPage,
  needs: { company: { value: "join" }, id: { from: "GET /companies/:company", pick: (r) => (r.data.pageData.jobs.items[0] ? String(r.data.pageData.jobs.items[0].id) : undefined) } },
});
