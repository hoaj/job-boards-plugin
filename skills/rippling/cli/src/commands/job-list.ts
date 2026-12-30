import { z } from "zod";
import { defineCommand } from "../runtime/command";
import listJobs from "../operations/listJobs";
import { boardOf, slugOf } from "../lib/rippling";
import { boardOut, notFound } from "../lib/job";

export default defineCommand({
  name: "job list",
  summary: "A company's open jobs on Rippling: title, places, department; a job's description, type, date and pay with job show",
  args: z.object({
    company: z.string().min(1).describe("the company's Rippling board slug (rippling) or its board link (https://ats.rippling.com/rippling/jobs)"),
  }),
  uses: [listJobs],
  output: boardOut,
  run: async ({ company }, { call }) => {
    const slug = slugOf(company);
    const rows = await notFound(call(listJobs, { company: slug }), `Rippling has no public job board "${slug}".`);
    return boardOf(slug, rows);
  },
});
