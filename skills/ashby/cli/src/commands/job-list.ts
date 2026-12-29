import { z } from "zod";
import { defineCommand } from "../runtime/command";
import getJobBoard from "../operations/getJobBoard";
import { boardOf, slugOf } from "../lib/ashby";
import { boardOut, notFound } from "../lib/job";

export default defineCommand({
  name: "job list",
  summary: "A company's open jobs on Ashby: title, locations, country, workplace, department, team, type, published pay, date; descriptions with --details",
  args: z.object({
    company: z.string().min(1).describe("the company's Ashby board name (openai) or its board link (https://jobs.ashbyhq.com/openai)"),
    details: z.boolean().default(false).describe("also print descriptions (Ashby sends them either way)"),
  }),
  uses: [getJobBoard],
  output: boardOut,
  run: async ({ company, details }, { call }) => {
    const name = slugOf(company);
    const r = await notFound(call(getJobBoard, { company: name }), `Ashby has no public job board "${name}".`);
    return boardOf(name, r, details);
  },
});
