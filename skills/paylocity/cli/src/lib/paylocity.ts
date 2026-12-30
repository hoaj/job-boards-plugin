// Paylocity Recruiting's public pages: a company's job page holds its open jobs as JSON (window.pageData.Jobs, no
// descriptions), a job's page holds the description in its JSON-LD. Their parsed answers, and the mapping into Job.
import { z } from "zod";
import { clean, emptyJob, employmentOf, isoOf, textOf, unique, type Board, type Job } from "./job";

const text = z.string().nullish();

const listed = z.object({
  JobId: z.number(),
  JobTitle: z.string(),
  LocationName: text,
  PublishedDate: text,
  IsInternal: z.boolean().nullish(),
  HiringDepartment: text,
  IsRemote: z.boolean().nullish(),
  JobLocation: z.object({ City: text, State: text, Country: text }).nullish(),
});
type Listed = z.infer<typeof listed>;

const refusal = { message: "neither the data nor the not-found block", path: ["data"] };
const either = (p: { data: unknown; gone: string | null }) => p.data !== null || p.gone !== null;

/** A company's job page: window.pageData, or the block that says the address holds nothing. */
export const companyPage = z.object({ data: z.object({ ModuleTitle: text, Jobs: z.array(listed) }).nullable(), gone: z.string().nullable() }).refine(either, refusal);
export type CompanyPage = z.infer<typeof companyPage>;

const posting = z.object({
  title: z.string(),
  datePosted: text,
  validThrough: text,
  employmentType: z.union([z.string(), z.array(z.string())]).nullish(),
  description: text,
  hiringOrganization: z.object({ name: text }).nullish(),
  jobLocation: z
    .object({ address: z.object({ addressLocality: text, addressRegion: text, addressCountry: z.union([z.string(), z.object({ name: text })]).nullish() }).nullish() })
    .nullish(),
});

/** A job's page: its JSON-LD JobPosting, or the block that says there is no such job. */
export const jobPage = z.object({ data: posting.nullable(), gone: z.string().nullable() }).refine(either, refusal);
export type JobPage = z.infer<typeof jobPage>;

const GUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/** The company's id (a GUID) from a job page link, lowercased, or the value as given. */
export function slugOf(company: string): string {
  const v = company.trim();
  const m = /^(?:https?:\/\/)?recruiting\.paylocity\.com\/recruiting\/jobs\/All\/([^/?#]+)/i.exec(v);
  return (m ? m[1]! : v).toLowerCase();
}

export const isGuid = (s: string) => new RegExp(`^${GUID.source}$`, "i").test(s);

export const companyUrl = (slug: string) => `https://recruiting.paylocity.com/recruiting/jobs/All/${slug}`;
export const jobUrl = (id: string) => `https://recruiting.paylocity.com/Recruiting/Jobs/Details/${id}`;

function listedJob(j: Listed): Job {
  const place = clean(j.LocationName) ?? (unique([j.JobLocation?.City, j.JobLocation?.State]).join(", ") || null);
  const url = jobUrl(String(j.JobId));
  const remote = j.IsRemote ?? null;
  return {
    id: String(j.JobId),
    title: j.JobTitle.trim(),
    url,
    ...emptyJob(),
    applyUrl: url,
    location: place,
    locations: place ? [place] : [],
    country: clean(j.JobLocation?.Country),
    remote,
    workplaceType: remote ? "remote" : null,
    department: clean(j.HiringDepartment),
    postedAt: isoOf(j.PublishedDate),
  };
}

export function boardOf(slug: string, name: string | null, list: Listed[]): Board {
  const jobs: Job[] = [];
  for (const j of list) if (!j.IsInternal && !jobs.some((x) => x.id === String(j.JobId))) jobs.push(listedJob(j));
  return { company: { slug, name, url: companyUrl(slug) }, total: jobs.length, jobs };
}

/** One job from its page's JSON-LD. */
export function jobOf(id: string, p: NonNullable<JobPage["data"]>): Job {
  const a = p.jobLocation?.address;
  const country = typeof a?.addressCountry === "string" ? a.addressCountry : a?.addressCountry?.name;
  const location = unique([a?.addressLocality, a?.addressRegion]).join(", ") || null;
  const html = clean(p.description);
  return {
    id,
    title: p.title.trim(),
    url: jobUrl(id),
    ...emptyJob(),
    applyUrl: jobUrl(id),
    location,
    locations: location ? [location] : [],
    country: clean(country),
    ...employmentOf(...[p.employmentType ?? []].flat()),
    postedAt: isoOf(p.datePosted),
    applicationDeadline: isoOf(p.validThrough),
    descriptionHtml: html,
    descriptionText: textOf(html),
  };
}
