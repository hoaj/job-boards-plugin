// Ashby's public job posting API (api.ashbyhq.com/posting-api/job-board/<name>): its answer, and its mapping into Job.
import { z } from "zod";
import { clean, emptyJob, employmentOf, isoOf, periodOf, salaryOf, segmentAfter, textOf, unique, type Board, type Job, type Workplace } from "./job";

const text = z.string().nullish();
const address = z.object({ postalAddress: z.object({ addressCountry: text, addressRegion: text, addressLocality: text }).nullish() }).nullish();

export const board = z.object({
  jobs: z.array(
    z.object({
      id: z.string().min(1),
      title: z.string(),
      jobUrl: z.string().min(1),
      applyUrl: text,
      department: text,
      team: text,
      employmentType: text,
      location: text,
      secondaryLocations: z.array(z.object({ location: text, address })).nullish(),
      address,
      isRemote: z.boolean().nullish(),
      workplaceType: text,
      isListed: z.boolean().nullish(),
      publishedAt: text,
      descriptionHtml: text,
      compensation: z
        .object({
          compensationTierSummary: text,
          summaryComponents: z
            .array(z.object({ compensationType: text, interval: text, currencyCode: text, minValue: z.number().nullish(), maxValue: z.number().nullish() }))
            .nullish(),
        })
        .nullish(),
    }),
  ),
});
type Posting = z.infer<typeof board>["jobs"][number];

/** A board name from a board link (jobs.ashbyhq.com/<name>, URL-decoded), or the name as given. */
export const slugOf = (company: string) => segmentAfter(company, /^(?:https?:\/\/)?jobs\.ashbyhq\.com\/([^/?#]+)/i);

const WORKPLACE: Record<string, Workplace> = { remote: "remote", hybrid: "hybrid", onsite: "onsite" };

export function jobOf(p: Posting, details: boolean): Job {
  const location = clean(p.location);
  const workplaceType = WORKPLACE[(p.workplaceType ?? "").toLowerCase().replace(/[^a-z]/g, "")] ?? null;
  const pay = p.compensation?.summaryComponents?.find((c) => c.compensationType === "Salary");
  const html = details ? clean(p.descriptionHtml) : null;
  return {
    id: p.id,
    title: p.title.trim(),
    url: p.jobUrl,
    ...emptyJob(),
    applyUrl: clean(p.applyUrl),
    location,
    locations: unique([location, ...(p.secondaryLocations ?? []).map((l) => l.location)]),
    country: clean(p.address?.postalAddress?.addressCountry),
    remote: p.isRemote ?? (workplaceType === null ? null : workplaceType === "remote"),
    workplaceType,
    department: clean(p.department),
    team: clean(p.team),
    ...employmentOf(p.employmentType),
    salary: pay
      ? salaryOf({ min: pay.minValue, max: pay.maxValue, currency: pay.currencyCode, period: periodOf(pay.interval), text: p.compensation?.compensationTierSummary })
      : null,
    postedAt: isoOf(p.publishedAt),
    descriptionHtml: html,
    descriptionText: textOf(html),
  };
}

export function boardOf(name: string, r: z.infer<typeof board>, details: boolean): Board {
  // isListed false: a job the company keeps off its board (shared by link only)
  const jobs = r.jobs.filter((j) => j.isListed !== false).map((j) => jobOf(j, details));
  return { company: { slug: name, name: null, url: `https://jobs.ashbyhq.com/${encodeURIComponent(name)}` }, total: jobs.length, jobs };
}
