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
    start: z.number().int().min(0).multipleOf(PAGE_SIZE).default(0).describe("the position in the list to read from, a multiple of 10: the next an earlier call printed"),
    max: z.number().int().positive().optional().describe("stop once this many jobs are read, in whole pages of 10 (default: the whole list); next says where to go on"),
  }),
  uses: [getCareers, searchPositions, listJobs],
  output: boardOut.extend({ next: z.number().int().nullable() }),
  run: async ({ company, start: from, max }, { call, note }) => {
    const tenant = tenantOf(company);
    const site = await careersOf(call, tenant);
    const domain = site.branding.domain;
    const jobs: Job[] = [];
    const seen = new Set<string>();
    let total = 0;
    let name = nameOf(site);
    let next: number | null = null;
    for (let start = from; ; start += PAGE_SIZE) {
      if (start > from) await Bun.sleep(timing.pauseMs);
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
      if (max !== undefined && jobs.length >= max) {
        next = start + PAGE_SIZE;
        break;
      }
      if (start > from && start % 500 === 0) note(`${jobs.length} of ${total} jobs read`);
    }
    return { company: { slug: tenant, name, url: siteUrl(tenant) }, total: jobs.length, jobs, next };
  },
});
