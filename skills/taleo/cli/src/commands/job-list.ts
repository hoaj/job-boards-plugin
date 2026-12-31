import { z } from "zod";
import { defineCommand, inputFailure } from "../runtime/command";
import getDefaultSearchPage from "../operations/getDefaultSearchPage";
import getSearchPage from "../operations/getSearchPage";
import searchJobs from "../operations/searchJobs";
import { boardOut, type Job } from "../lib/job";
import { sectionOf } from "../lib/sectionPage";
import { companyOf, jobOf, knownSections, searchUrl } from "../lib/taleo";
import { timing } from "../lib/timing";

export default defineCommand({
  name: "job list",
  summary: "A company's open jobs on Oracle Taleo: title, places, department, date, job number (25 a page, 1 s apart); a job's description with job show",
  args: z.object({
    company: z.string().min(1).describe("the company's Taleo tenant (who), tenant:section (who:ex) or its careers link (https://who.taleo.net/careersection/ex/jobsearch.ftl)"),
    start: z.number().int().min(0).default(0).describe("the position in the list to read from: the next an earlier call printed"),
    max: z.number().int().positive().optional().describe("stop once this many jobs are read, in whole pages of 25 (default: the whole list); next says where to go on"),
  }),
  uses: [getDefaultSearchPage, getSearchPage, searchJobs],
  output: boardOut.extend({ next: z.number().int().nullable() }),
  run: async ({ company, start: from, max }, { call, note }) => {
    const { tenant, section, slug } = companyOf(company);
    // A named section is read alone; a bare tenant over its known sections and its default one, merged by job id.
    const named = section === null ? [...knownSections(tenant), null] : [section];
    const jobs: Job[] = [];
    const seen = new Set<string>();
    const read = new Set<string>();
    let failed: unknown;
    let url = searchUrl(tenant, section);
    let offset = 0; // the positions of the sections before this one
    let next: number | null = null;
    for (const [at, name] of named.entries()) {
      if (at > 0) await Bun.sleep(timing.pauseMs);
      let found;
      try {
        found = await sectionOf(call, tenant, name);
      } catch (e) {
        // one section of several that is gone or unreadable does not lose the others
        if (named.length === 1 || (e as { kind?: string }).kind !== "input") throw e;
        note((e as Error).message);
        failed = e;
        continue;
      }
      if (read.has(found.code)) continue;
      read.add(found.code);
      if (read.size === 1) url = searchUrl(tenant, found.code);
      const skip = Math.max(0, from - offset);
      let pageNo: number | null = null;
      let total = 0;
      for (;;) {
        await Bun.sleep(timing.pauseMs);
        const no: number = pageNo ?? Math.floor(skip / timing.pageSize) + 1;
        const r = await call(searchJobs, { company: tenant, portal: found.portal, pageNo: no });
        if (typeof r === "string" || r.careerSectionUnAvailable) {
          const gone = `Taleo says the career section at ${searchUrl(tenant, found.code)} is unavailable.`;
          if (named.length === 1) inputFailure(gone);
          note(gone);
          total = 0;
          break;
        }
        total = r.pagingData.totalCount;
        if (skip >= total) break;
        for (const row of r.requisitionList) {
          const job = jobOf(tenant, found.code, found.names, row);
          if (!seen.has(job.id)) seen.add(job.id), jobs.push(job);
        }
        const end = no * r.pagingData.pageSize;
        // Taleo counts jobs it does not return, so a page may hold few rows or none with more on later pages
        if (end >= total) break;
        if (max !== undefined && jobs.length >= max) {
          next = offset + end;
          break;
        }
        pageNo = no + 1;
        if (no % 20 === 0) note(`${jobs.length} of ${total} jobs read`);
      }
      if (next !== null) break;
      offset += total;
      if (max !== undefined && jobs.length >= max && at < named.length - 1) {
        next = offset;
        break;
      }
    }
    if (read.size === 0) throw failed;
    return { company: { slug, name: null, url }, total: jobs.length, jobs, next };
  },
});
