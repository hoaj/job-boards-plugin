import { z } from "zod";
import { defineCommand } from "../runtime/command";
import listPositions from "../operations/listPositions";
import { boardOf, slugOf } from "../lib/breezy";
import { boardOut, notFound } from "../lib/job";

export default defineCommand({
  name: "job list",
  summary: "A company's open jobs on Breezy HR: title, locations, country, remote, department, type, salary text, date (no descriptions)",
  args: z.object({
    company: z.string().min(1).describe("the company's Breezy HR slug (handsome-brook-farms) or its careers site link (https://handsome-brook-farms.breezy.hr)"),
  }),
  uses: [listPositions],
  output: boardOut,
  run: async ({ company }, { call }) => {
    const slug = slugOf(company);
    const f = await notFound(call(listPositions, { company: slug }), `Breezy HR has no public careers site "${slug}".`);
    return boardOf(slug, null, f);
  },
});
