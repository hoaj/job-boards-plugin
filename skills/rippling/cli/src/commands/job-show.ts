import { z } from "zod";
import { defineCommand, inputFailure } from "../runtime/command";
import getJob from "../operations/getJob";
import { boardUrl, jobOf, slugOf } from "../lib/rippling";
import { boardOut, clean, jobOut, notFound } from "../lib/job";

export default defineCommand({
  name: "job show",
  summary: "One job on a Rippling board, with its description, employment type, date and published pay (the job list lacks them)",
  args: z.object({
    company: z.string().min(1).describe("the company's Rippling board slug (rippling) or its board link (https://ats.rippling.com/rippling/jobs)"),
    id: z.string().min(1).describe("the job's id (a UUID), as job list prints it"),
  }),
  uses: [getJob],
  output: z.object({ company: boardOut.shape.company, job: jobOut }),
  run: async ({ company, id }, { call }) => {
    const slug = slugOf(company);
    if (!/^[0-9a-f-]{36}$/i.test(id)) inputFailure(`"${id}" is no Rippling job id: job list prints them (UUIDs).`);
    const d = await notFound(call(getJob, { company: slug, id: id.toLowerCase() }), `Rippling has no open job ${id} on "${slug}".`);
    return { company: { slug, name: clean(d.companyName), url: boardUrl(slug) }, job: jobOf(d) };
  },
});
