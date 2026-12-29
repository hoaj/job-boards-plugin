import { z } from "zod";
import { defineCommand } from "../runtime/command";
import getFeed from "../operations/getFeed";
import { boardOf, lacksDescription, slugOf } from "../lib/personio";
import { boardOut, notFound } from "../lib/job";

export default defineCommand({
  name: "job list",
  summary: "A company's open jobs on Personio: title, offices, department, category, type and schedule, date; descriptions with --details",
  args: z.object({
    company: z.string().min(1).describe("the company's Personio slug (personio) or its jobs page link (https://personio.jobs.personio.de)"),
    details: z.boolean().default(false).describe("also print descriptions (one more call when the default feed lacks them: the English feed)"),
  }),
  uses: [getFeed],
  output: boardOut,
  run: async ({ company, details }, { call }) => {
    const slug = slugOf(company);
    const f = await notFound(call(getFeed, { company: slug }), `Personio has no public job board "${slug}".`);
    const english = details && lacksDescription(f) ? await call(getFeed, { company: slug, language: "en" }) : undefined;
    return boardOf(slug, f, details, english);
  },
});
