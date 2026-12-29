import { z } from "zod";
import { defineCommand } from "../runtime/command";
import listJobs from "../operations/listJobs";
import { boardOf, slugOf } from "../lib/greenhouse";
import { boardOut, notFound } from "../lib/job";

export default defineCommand({
  name: "job list",
  summary: "A company's open jobs on Greenhouse: title, locations, published pay, dates; descriptions, departments and offices with --details",
  args: z.object({
    company: z.string().min(1).describe("the company's board token (stripe) or its board link (https://job-boards.greenhouse.io/stripe)"),
    details: z.boolean().default(false).describe("also read descriptions, departments and offices (a much larger answer)"),
  }),
  uses: [listJobs],
  output: boardOut,
  run: async ({ company, details }, { call }) => {
    const token = slugOf(company);
    const r = await notFound(call(listJobs, { company: token, details }), `Greenhouse has no public job board "${token}".`);
    return boardOf(token, r);
  },
});
