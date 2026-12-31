import { z } from "zod";
import { defineCommand, inputFailure } from "../runtime/command";
import getDefaultSearchPage from "../operations/getDefaultSearchPage";
import getSearchPage from "../operations/getSearchPage";
import getJobPage from "../operations/getJobPage";
import { boardOut, clean, jobOut } from "../lib/job";
import { sectionOf } from "../lib/sectionPage";
import { companyOf, knownSections, noSection, searchUrl, shownJobOf } from "../lib/taleo";
import { timing } from "../lib/timing";

export default defineCommand({
  name: "job show",
  summary: "One job on a Taleo career section, with its description (the job list lacks it)",
  args: z.object({
    company: z.string().min(1).describe("the company's Taleo tenant (who), tenant:section (who:ex) or its careers link"),
    id: z.string().min(1).describe("the job's id (a number), as job list prints it"),
  }),
  uses: [getDefaultSearchPage, getSearchPage, getJobPage],
  output: z.object({ company: boardOut.shape.company, job: jobOut }),
  run: async ({ company, id }, { call, note }) => {
    const { tenant, section, slug } = companyOf(company);
    if (!/^\d+$/.test(id)) inputFailure(`"${id}" is no Taleo job id: job list prints them (digits only).`);
    const gone = `Taleo has no open job ${id} on "${slug}".`;
    // A bare tenant: the sections job list reads, the first that has the job.
    const named = section === null ? [...knownSections(tenant), null] : [section];
    for (const [at, name] of named.entries()) {
      if (at > 0) await Bun.sleep(timing.pauseMs);
      try {
        let code = name;
        if (code === null) {
          code = (await sectionOf(call, tenant, null)).code;
          await Bun.sleep(timing.pauseMs);
        }
        const page = await noSection(call(getJobPage, { company: tenant, section: code, job: id }), gone);
        const title = clean(page.title);
        if (page.gone !== null || page.history === null || title === null) continue;
        return { company: { slug, name: null, url: searchUrl(tenant, code) }, job: shownJobOf(tenant, code, id, title, page.history) };
      } catch (e) {
        // as in job list: one section of several that is gone or unreadable does not lose the others
        if (named.length === 1 || (e as { kind?: string }).kind !== "input") throw e;
        note((e as Error).message);
      }
    }
    inputFailure(gone);
  },
});
