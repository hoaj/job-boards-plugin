import { z } from "zod";
import { defineCommand, inputFailure } from "../runtime/command";
import getCompany from "../operations/getCompany";
import { boardOf, isGuid, slugOf } from "../lib/paylocity";
import { boardOut, clean, notFound } from "../lib/job";

export default defineCommand({
  name: "job list",
  summary: "A company's open jobs on Paylocity Recruiting: title, location, country, remote, department, date; a job's description with job show",
  args: z.object({
    company: z.string().min(1).describe("the company's Paylocity id, a GUID, or its job page link (https://recruiting.paylocity.com/recruiting/jobs/All/<id>)"),
  }),
  uses: [getCompany],
  output: boardOut,
  run: async ({ company }, { call }) => {
    const slug = slugOf(company);
    if (!isGuid(slug)) inputFailure(`"${slug}" is no Paylocity company id (a GUID, as in the job page link).`);
    const none = `Paylocity has no public job page "${slug}".`;
    const p = await notFound(call(getCompany, { company: slug }), none);
    if (p.data === null) inputFailure(none);
    return boardOf(slug, clean(p.data.ModuleTitle), p.data.Jobs);
  },
});
