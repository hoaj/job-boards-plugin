import { z } from "zod";
import { defineCommand } from "../runtime/command";
import listPostings from "../operations/listPostings";
import { boardOf, slugOf } from "../lib/pinpoint";
import { boardOut, notFound } from "../lib/job";

export default defineCommand({
  name: "job list",
  summary: "A company's open jobs on Pinpoint: title, place, workplace, department, type, published pay, deadline; descriptions with --details",
  args: z.object({
    company: z.string().min(1).describe("the company's Pinpoint slug (5starnutrition) or its careers site link (https://5starnutrition.pinpointhq.com)"),
    details: z.boolean().default(false).describe("also print descriptions (the feed always holds them; without this flag they are left out)"),
  }),
  uses: [listPostings],
  output: boardOut,
  run: async ({ company, details }, { call }) => {
    const slug = slugOf(company);
    const f = await notFound(call(listPostings, { company: slug }), `Pinpoint has no public careers site "${slug}".`);
    return boardOf(slug, f, details);
  },
});
