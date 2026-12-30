import { z } from "zod";
import { defineCommand, inputFailure } from "../runtime/command";
import getJob from "../operations/getJob";
import { companyUrl, jobOf, slugOf } from "../lib/paylocity";
import { boardOut, clean, jobOut, notFound } from "../lib/job";

export default defineCommand({
  name: "job show",
  summary: "One job on Paylocity Recruiting, with its description and dates (the job list lacks them)",
  args: z.object({
    company: z.string().min(1).describe("the company's Paylocity id or job page link, as for job list"),
    id: z.string().min(1).describe("the job's id, as job list prints it (digits)"),
  }),
  uses: [getJob],
  output: z.object({ company: boardOut.shape.company, job: jobOut }),
  run: async ({ company, id }, { call }) => {
    const slug = slugOf(company);
    if (!/^\d+$/.test(id)) inputFailure(`"${id}" is no Paylocity job id: job list prints them (digits only).`);
    const none = `Paylocity has no open job ${id}.`;
    const p = await notFound(call(getJob, { id }), none);
    if (p.data === null) inputFailure(none);
    return { company: { slug, name: clean(p.data.hiringOrganization?.name), url: companyUrl(slug) }, job: jobOf(id, p.data) };
  },
});
