// From captures/job-list/POST-careersection-rest-jobboard-searchjobs.shape.json: the search the job search page POSTs,
// 25 jobs a page. It only searches.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { hostLabel } from "../lib/job";
import { hostOf, portalOf, searchResult, unavailable } from "../lib/taleo";

export default defineOperation({
  name: "POST /careersection/rest/jobboard/searchjobs",
  effect: "read",
  rest: {
    method: "POST",
    path: "/careersection/rest/jobboard/searchjobs",
    host: (v) => hostOf(v.company),
    query: (v) => ({ lang: "en", portal: v.portal }),
    // every filter empty: the whole list
    body: (v) => ({
      multilineEnabled: false,
      fieldData: { fields: { KEYWORD: "", LOCATION: "" }, valid: true },
      filterSelectionParam: { searchFilterSelections: [] },
      advancedSearchFiltersSelectionParam: { searchFilterSelections: [] },
      pageNo: v.pageNo,
    }),
  },
  variables: z.object({ company: hostLabel, portal: z.string().regex(/^\d+$/), pageNo: z.number().int().positive() }),
  response: z.union([searchResult, unavailable]),
  needs: {
    company: { value: "who" },
    portal: { from: "GET /careersection/:section/jobsearch.ftl", pick: (r) => portalOf(r) ?? undefined },
    pageNo: { value: 1 },
  },
});
