import { z } from "zod";
import { defineCommand, inputFailure } from "../runtime/command";
import getCareers from "../operations/getCareers";
import getPositionDetails from "../operations/getPositionDetails";
import getJob from "../operations/getJob";
import { boardOut, clean, employmentOf, jobOut, notFound } from "../lib/job";
import { nameOf, pcsxJobOf, siteUrl, tenantOf, v2JobOf } from "../lib/eightfold";
import { careersOf } from "../lib/careers";

export default defineCommand({
  name: "job show",
  summary: "One job on an Eightfold careers site, with its description (the job list lacks it)",
  args: z.object({
    company: z.string().min(1).describe("the company's Eightfold tenant (micron) or its careers site link (https://micron.eightfold.ai/careers)"),
    id: z.string().min(1).describe("the job's id, as job list prints it"),
  }),
  uses: [getCareers, getPositionDetails, getJob],
  output: z.object({ company: boardOut.shape.company, job: jobOut }),
  run: async ({ company, id }, { call }) => {
    const tenant = tenantOf(company);
    if (!/^\d+$/.test(id)) inputFailure(`"${id}" is no Eightfold job id: job list prints them (digits only).`);
    const site = await careersOf(call, tenant);
    const domain = site.branding.domain;
    const gone = `Eightfold has no open job ${id} on "${tenant}".`;
    const out = { slug: tenant, name: nameOf(site), url: siteUrl(tenant) };
    if (site.pcsx !== null) {
      const d = (await notFound(call(getPositionDetails, { company: tenant, domain, position_id: id }), gone)).data;
      const job = pcsxJobOf(tenant, domain, d, clean(d.jobDescription), clean(d.positionUserActions?.applyAction?.applyUrl));
      return { company: out, job: { ...job, ...employmentOf(...(d.efcustomTextTimeType ?? [])) } };
    }
    const p = await notFound(call(getJob, { company: tenant, domain, id }), gone);
    return { company: out, job: v2JobOf(tenant, domain, p, true) };
  },
});
