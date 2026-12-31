// From captures/job-list/GET-careersection-section-jobsearch.ftl.shape.json: a career section's job search page, with
// its portal number and the headers of its list.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { hostLabel } from "../lib/job";
import { hostOf, searchPage, searchPageFields, sectionName } from "../lib/taleo";

export default defineOperation({
  name: "GET /careersection/:section/jobsearch.ftl",
  effect: "read",
  rest: { method: "GET", path: "/careersection/:section/jobsearch.ftl", host: (v) => hostOf(v.company), query: () => ({ lang: "en" }) },
  html: { fields: searchPageFields },
  variables: z.object({ company: hostLabel, section: sectionName }),
  response: searchPage,
  // The World Health Organization's public career section.
  needs: { company: { value: "who" }, section: { value: "ex" } },
});
