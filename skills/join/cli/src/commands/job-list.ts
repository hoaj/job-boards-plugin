import { z } from "zod";
import { defineCommand } from "../runtime/command";
import getCompany from "../operations/getCompany";
import { boardOf, slugOf, timing } from "../lib/join";
import { boardOut, clean, notFound } from "../lib/job";

export default defineCommand({
  name: "job list",
  summary: "A company's open jobs on JOIN: title, city, country, workplace, category, type (5 a page, 1 s apart); a job's description, dates and pay with job show",
  args: z.object({
    company: z.string().min(1).describe("the company's JOIN slug (join) or its company page link (https://join.com/companies/join)"),
  }),
  uses: [getCompany],
  output: boardOut,
  run: async ({ company }, { call }) => {
    const slug = slugOf(company);
    const first = await notFound(call(getCompany, { company: slug }), `JOIN has no company page "${slug}".`);
    const items = [...first.data.pageData.jobs.items];
    for (let page = 2; page <= first.data.pageData.jobs.pagination.pageCount; page++) {
      await Bun.sleep(timing.pauseMs);
      items.push(...(await call(getCompany, { company: slug, page: String(page) })).data.pageData.jobs.items);
    }
    return boardOf(slug, clean(first.data.pageData.company?.name), items);
  },
});
