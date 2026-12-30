import { z } from "zod";
import { defineCommand } from "../runtime/command";
import getFeed from "../operations/getFeed";
import { boardOf, slugOf } from "../lib/jazzhr";
import { boardOut, notFound } from "../lib/job";

export default defineCommand({
  name: "job list",
  summary: "A company's open jobs on JazzHR: title, place, country, department, type; descriptions with --details",
  args: z.object({
    company: z.string().min(1).describe("the company's JazzHR slug (brennancenter) or its jobs page link (https://brennancenter.applytojob.com)"),
    details: z.boolean().default(false).describe("also print descriptions (the feed always holds them; without this flag they are left out)"),
  }),
  uses: [getFeed],
  output: boardOut,
  run: async ({ company, details }, { call }) => {
    const slug = slugOf(company);
    const f = await notFound(call(getFeed, { company: slug }), `JazzHR has no public job board "${slug}".`);
    return boardOf(slug, f, details);
  },
});
