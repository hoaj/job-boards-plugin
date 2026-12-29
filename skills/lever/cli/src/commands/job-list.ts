import { z } from "zod";
import { defineCommand } from "../runtime/command";
import listPostings from "../operations/listPostings";
import { boardOf, slugOf } from "../lib/lever";
import { boardOut, notFound } from "../lib/job";

export default defineCommand({
  name: "job list",
  summary: "A company's open jobs on Lever (US or EU): title, locations, workplace, team, commitment, published pay, date; descriptions with --details",
  args: z.object({
    company: z.string().min(1).describe("the company's Lever slug (leverdemo) or its board link (https://jobs.lever.co/leverdemo, https://jobs.eu.lever.co/x)"),
    region: z.enum(["us", "eu"]).optional().describe("us (api.lever.co, the default) or eu (api.eu.lever.co); a jobs.eu.lever.co link says eu itself"),
    details: z.boolean().default(false).describe("also print descriptions (Lever sends them either way)"),
  }),
  uses: [listPostings],
  output: boardOut,
  run: async ({ company, region, details }, { call }) => {
    const link = slugOf(company);
    const r = region ?? link.region ?? "us";
    const where = r === "eu" ? "Lever EU" : "Lever";
    const answer = await notFound(call(listPostings, { company: link.slug, region: r }), `${where} has no public job board "${link.slug}".`);
    return boardOf(link.slug, r, answer, details);
  },
});
