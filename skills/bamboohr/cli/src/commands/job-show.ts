import { z } from "zod";
import { defineCommand, inputFailure } from "../runtime/command";
import getOpening from "../operations/getOpening";
import { boardUrl, noBoard, shownJobOf, slugOf } from "../lib/bamboohr";
import { boardOut, jobOut } from "../lib/job";

export default defineCommand({
  name: "job show",
  summary: "One job on a BambooHR careers site, with its description, date and published pay (the job list lacks them)",
  args: z.object({
    company: z.string().min(1).describe("the company's BambooHR slug (eco) or its careers site link (https://eco.bamboohr.com/careers)"),
    id: z.string().min(1).describe("the job's id (a number), as job list prints it"),
  }),
  uses: [getOpening],
  output: z.object({ company: boardOut.shape.company, job: jobOut }),
  run: async ({ company, id }, { call }) => {
    const slug = slugOf(company);
    if (!/^\d+$/.test(id)) inputFailure(`"${id}" is no BambooHR job id: job list prints them (digits only).`);
    const r = await noBoard(call(getOpening, { company: slug, id }), `BambooHR has no open job ${id} on "${slug}".`);
    if (typeof r === "string") inputFailure(`BambooHR says the account of "${slug}" has expired.`);
    return { company: { slug, name: null, url: boardUrl(slug) }, job: shownJobOf(slug, id, r.result.jobOpening) };
  },
});
