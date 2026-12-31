// Our own Operation, the same page as captures/job-list/GET-careersection-section-jobsearch.ftl.shape.json: a tenant's
// /careersection/jobsearch.ftl redirects to its default section's job search page.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { hostLabel } from "../lib/job";
import { hostOf, searchPage, searchPageFields } from "../lib/taleo";

export default defineOperation({
  name: "GET /careersection/jobsearch.ftl",
  effect: "read",
  rest: { method: "GET", path: "/careersection/jobsearch.ftl", host: (v) => hostOf(v.company), query: () => ({ lang: "en" }) },
  html: { fields: searchPageFields },
  variables: z.object({ company: hostLabel }),
  response: searchPage,
  needs: { company: { value: "who" } },
});
