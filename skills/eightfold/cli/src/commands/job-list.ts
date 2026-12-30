import { z } from "zod";
import { defineCommand } from "../runtime/command";
import getCareers from "../operations/getCareers";
import searchPositions from "../operations/searchPositions";
import listJobs from "../operations/listJobs";
import { boardOut, type Job } from "../lib/job";
import { nameOf, PAGE_SIZE, pcsxJobOf, siteUrl, tenantOf, timing, v2JobOf, withBackoff } from "../lib/eightfold";
import { careersOf } from "../lib/careers";

export default defineCommand({
  name: "job list",
  summary: "A company's open jobs on Eightfold: title, places, country, workplace, department, date (10 a call, 2 s apart); a job's description with job show",
  args: z.object({
    company: z.string().min(1).describe("the company's Eightfold tenant (micron) or its careers site link (https://micron.eightfold.ai/careers)"),
  }),
  uses: [getCareers, searchPositions, listJobs],
  output: boardOut,
  run: async ({ company }, { call, note }) => {
    const tenant = tenantOf(company);
    const site = await careersOf(call, tenant);
    const domain = site.branding.domain;
    const jobs: Job[] = [];
    const seen = new Set<string>();
    let total = 0;
    let name = nameOf(site);
    for (let start = 0; ; start += PAGE_SIZE) {
      if (start > 0) await Bun.sleep(timing.pauseMs);
      const vars = { company: tenant, domain, start: String(start) };
      let page: Job[];
      if (site.pcsx !== null) {
        const r = await withBackoff(() => call(searchPositions, vars), note);
        total = r.data.count;
        page = r.data.positions.map((p) => pcsxJobOf(tenant, domain, p));
      } else {
        const r = await withBackoff(() => call(listJobs, vars), note);
        total = r.count;
        name ??= r.branding?.companyName?.trim() || null;
        page = r.positions.map((p) => v2JobOf(tenant, domain, p));
      }
      for (const j of page) if (!seen.has(j.id)) seen.add(j.id), jobs.push(j);
      if (page.length === 0 || start + PAGE_SIZE >= total) break;
      if (start > 0 && start % 500 === 0) note(`${jobs.length} of ${total} jobs read`);
    }
    return { company: { slug: tenant, name, url: siteUrl(tenant) }, total: jobs.length, jobs };
  },
});
