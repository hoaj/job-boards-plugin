// From captures/job-list: a company's Paylocity job page, whose script assigns window.pageData with the open jobs. An
// address with no company redirects to /Recruiting/jobs/JobNotFound (div.badjob).
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { companyPage, isGuid } from "../lib/paylocity";

export default defineOperation({
  name: "GET /recruiting/jobs/All/:company",
  effect: "read",
  rest: { method: "GET", path: "/recruiting/jobs/All/:company" },
  html: { fields: { data: { css: "script", jsVar: "pageData" }, gone: "div.badjob" } },
  variables: z.object({ company: z.string().refine(isGuid, "a Paylocity company id is a GUID") }),
  response: companyPage,
  // A small US maintenance company's public job page.
  needs: { company: { value: "7ff1b404-06f2-4d7f-8b19-149af29fbf11" } },
});
