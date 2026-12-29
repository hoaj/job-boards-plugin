import { z } from "zod";
import { defineCommand } from "../runtime/command";
import listOffers from "../operations/listOffers";
import { boardOf, orApiDisabled, slugOf } from "../lib/recruitee";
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
    const r = await notFound(orApiDisabled(call(listOffers, { company: slug })), `Recruitee has no public job board "${slug}".`);
    return boardOf(slug, r, details);
  },
});
