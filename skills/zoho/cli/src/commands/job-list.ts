import { z } from "zod";
import { defineCommand, inputFailure } from "../runtime/command";
import getCareers from "../operations/getCareers";
import { boardOf, slugOf } from "../lib/zoho";
import { boardOut, notFound } from "../lib/job";

export default defineCommand({
  name: "job list",
  summary: "A company's open jobs on Zoho Recruit: title, place, country, remote, type, date; descriptions with --details",
  args: z.object({
    company: z.string().min(1).describe("the company's Zoho Recruit slug (agileengine) or its careers site link (https://agileengine.zohorecruit.com)"),
    details: z.boolean().default(false).describe("also print descriptions (the page holds them where the company shows them; without this flag they are left out)"),
  }),
  uses: [getCareers],
  output: boardOut,
  run: async ({ company, details }, { call }) => {
    const slug = slugOf(company);
    const none = `Zoho Recruit has no public careers site "${slug}".`;
    const p = await notFound(call(getCareers, { company: slug }), none);
    if (p.jobs === null) inputFailure(none);
    return boardOf(slug, p.jobs, details);
  },
});
