import { z } from "zod";
import { defineCommand } from "../runtime/command";
import getAccount from "../operations/getAccount";
import { boardOf, slugOf } from "../lib/workable";
import { boardOut, notFound } from "../lib/job";

export default defineCommand({
  name: "job list",
  summary: "A company's open jobs on Workable: title, locations, country, remote, department, type, date; descriptions with --details",
  args: z.object({
    company: z.string().min(1).describe("the company's Workable slug (huggingface) or its board link (https://apply.workable.com/huggingface)"),
    details: z.boolean().default(false).describe("also read descriptions (an answer about ten times larger)"),
  }),
  uses: [getAccount],
  output: boardOut,
  run: async ({ company, details }, { call }) => {
    const slug = slugOf(company);
    const r = await notFound(call(getAccount, { company: slug, details }), `Workable has no public job board "${slug}".`);
    return boardOf(slug, r);
  },
});
