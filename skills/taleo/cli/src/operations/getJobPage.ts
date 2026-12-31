// From captures/job-show/GET-careersection-section-jobdetail.ftl.shape.json: a job's page, with its description.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { hostLabel } from "../lib/job";
import { hostOf, jobPage, sectionName } from "../lib/taleo";

export default defineOperation({
  name: "GET /careersection/:section/jobdetail.ftl",
  effect: "read",
  rest: { method: "GET", path: "/careersection/:section/jobdetail.ftl", host: (v) => hostOf(v.company), query: (v) => ({ job: v.job, lang: "en" }) },
  html: {
    fields: {
      title: { css: 'meta[property="og:title"]', attr: "content" },
      history: { css: "input#initialHistory", attr: "value" },
      gone: { css: "#requisitionUnavailableInterface", attr: "id" },
      pageTitle: "title",
    },
  },
  variables: z.object({ company: hostLabel, section: sectionName, job: z.string().regex(/^\d+$/) }),
  response: jobPage,
  needs: {
    company: { value: "who" },
    section: { value: "ex" },
    job: { from: "POST /careersection/rest/jobboard/searchjobs", pick: (r) => (typeof r === "string" ? undefined : r.requisitionList[0]?.jobId) },
  },
});
