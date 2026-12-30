// From captures/job-list/GET-companies-id.shape.json: a company page, whose inline JSON lists its jobs 5 a page (?page=).
import { z } from "zod";
import { defineOperation } from "../runtime/operation";
import { companyPage } from "../lib/join";

const slug = z.string().min(1).max(100).regex(/^[a-z0-9][a-z0-9._-]*$/, "a JOIN company slug has only lowercase letters, digits, dots, dashes and underscores");

export default defineOperation({
  name: "GET /companies/:company",
  effect: "read",
  rest: { method: "GET", path: "/companies/:company", query: (v) => ({ page: v.page }) },
  html: { fields: { data: { css: "script#island-page-data", json: true } } },
  variables: z.object({ company: slug, page: z.string().regex(/^\d+$/).optional() }),
  response: companyPage,
  // JOIN's own company page.
  needs: { company: { value: "join" } },
});
