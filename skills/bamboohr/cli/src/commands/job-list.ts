import { z } from "zod";
import { defineCommand, inputFailure } from "../runtime/command";
import listOpenings from "../operations/listOpenings";
import { boardOf, noBoard, slugOf } from "../lib/bamboohr";
import { boardOut } from "../lib/job";

export default defineCommand({
  name: "job list",
  summary: "A company's open jobs on BambooHR: title, place, workplace, department, type; a job's description, date and pay with job show",
  args: z.object({
    company: z.string().min(1).describe("the company's BambooHR slug (eco) or its careers site link (https://eco.bamboohr.com/careers)"),
  }),
  uses: [listOpenings],
  output: boardOut,
  run: async ({ company }, { call }) => {
    const slug = slugOf(company);
    const r = await noBoard(call(listOpenings, { company: slug }), `BambooHR has no public careers site "${slug}".`);
    if (typeof r === "string") inputFailure(`BambooHR says the account of "${slug}" has expired.`);
    return boardOf(slug, r);
  },
});
