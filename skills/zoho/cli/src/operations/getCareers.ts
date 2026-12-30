// From captures/job-list: a company's Zoho Recruit careers page, on its own <company>.zohorecruit.com host (rest.host).
// The jobs are the JSON in input#jobs; an address with no careers site answers 200 with .cl-error-block instead.
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { hostLabel } from "../lib/job";
import { hostOf, page } from "../lib/zoho";

export default defineOperation({
  name: "GET /jobs/Careers",
  effect: "read",
  rest: { method: "GET", path: "/jobs/Careers", host: (v) => hostOf(v.company) },
  html: { fields: { jobs: { css: "input#jobs", attr: "value" }, error: ".cl-error-block" } },
  variables: z.object({ company: hostLabel }),
  response: page,
  // A public careers site with many jobs open (a software services company).
  needs: { company: { value: "agileengine" } },
});
