import { z } from "zod";
import { defineCommand } from "../runtime/command";
import listOffers from "../operations/listOffers";
import { asInput, boardOf, RESERVED, slugOf } from "../lib/recruitee";
import { inputFailure } from "../runtime/command";
import { boardOut, notFound } from "../lib/job";

export default defineCommand({
  name: "job list",
  summary: "A company's open jobs on Recruitee: title, locations, country, workplace, department, type, published pay, dates, deadline; descriptions with --details",
  args: z.object({
    company: z.string().min(1).describe("the company's Recruitee slug (bunq) or its careers site link (https://bunq.recruitee.com)"),
    details: z.boolean().default(false).describe("also print descriptions and requirements (Recruitee sends them either way)"),
  }),
  uses: [listOffers],
  output: boardOut,
  run: async ({ company, details }, { call }) => {
    const slug = slugOf(company);
    if (RESERVED.includes(slug)) inputFailure(`"${slug}" is Recruitee's own site, not a company's careers site.`);
    const r = await notFound(asInput(call(listOffers, { company: slug }), slug), `Recruitee has no public job board "${slug}".`);
    return boardOf(slug, r, details);
  },
});
