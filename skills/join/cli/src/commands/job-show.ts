import { z } from "zod";
import { defineCommand, inputFailure } from "../runtime/command";
import getJob from "../operations/getJob";
import { companyUrl, jobOf, slugOf } from "../lib/join";
import { boardOut, clean, jobOut, notFound } from "../lib/job";

export default defineCommand({
  name: "job show",
  summary: "One job on JOIN, with its description, dates, language and published pay (the job list lacks them)",
  args: z.object({
    company: z.string().min(1).describe("the company's JOIN slug (join) or its company page link (https://join.com/companies/join)"),
    id: z.string().min(1).describe("the job's id, as job list prints it (digits)"),
  }),
  uses: [getJob],
  output: z.object({ company: boardOut.shape.company, job: jobOut }),
  run: async ({ company, id }, { call }) => {
    const slug = slugOf(company);
    if (!/^\d+$/.test(id)) inputFailure(`"${id}" is no JOIN job id: job list prints them (digits only).`);
    const p = await notFound(call(getJob, { company: slug, id }), `JOIN has no open job ${id} at "${slug}".`);
    return { company: { slug, name: clean(p.data.pageData.job.company?.name), url: companyUrl(slug) }, job: jobOf(slug, p) };
  },
});
