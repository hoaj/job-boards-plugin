// JOIN (join.com): a company page lists its jobs 5 a page in its inline JSON (script#island-page-data), a job page holds
// the job itself. Their parsed JSON, and its mapping into Job.
import { z } from "zod";
import { clean, emptyJob, employmentOf, isoOf, periodOf, salaryOf, textOf, unique, type Board, type Job, type Workplace } from "./job";

const text = z.string().nullish();
const named = z.object({ name: text }).nullish();
const city = z.object({ cityName: text, countryName: text }).nullish();
const country = z.object({ iso3166: text }).nullish();
const money = z.object({ amount: z.number().nullish(), currency: text }).nullish();

const item = z.object({
  id: z.number(),
  idParam: z.string().min(1),
  title: z.string(),
  workplaceType: text,
  city,
  country,
  employmentType: named,
  category: named,
});
type Item = z.infer<typeof item>;

const company = z.object({ name: text, domain: text }).nullish();

/** A company page's inline JSON. */
export const companyPage = z.object({
  data: z.object({
    pageData: z.object({
      company,
      jobs: z.object({ items: z.array(item), pagination: z.object({ page: z.number(), pageCount: z.number(), total: z.number() }) }),
    }),
  }),
});
export type CompanyPage = z.infer<typeof companyPage>;

const job = item.extend({
  createdAt: text,
  updatedAt: text,
  description: text,
  language: z.object({ iso6391: text }).nullish(),
  employmentType: z.object({ name: text, googleType: text }).nullish(),
  salaryFrequency: text,
  salaryAmountFrom: money,
  salaryAmountTo: money,
  company,
});

/** A job page's inline JSON. */
export const jobPage = z.object({ data: z.object({ pageData: z.object({ job }) }) });
export type JobPage = z.infer<typeof jobPage>;

/** A company slug from a company or job link (join.com/companies/<slug>), lowercased, or the slug as given. */
export function slugOf(company: string): string {
  const m = /^(?:https?:\/\/)?(?:www\.)?join\.com\/companies\/([^/?#]+)/i.exec(company.trim());
  return (m ? m[1]! : company.trim()).toLowerCase();
}

export const companyUrl = (slug: string) => `https://join.com/companies/${slug}`;

const WORKPLACE: Record<string, Workplace> = { remote: "remote", hybrid: "hybrid", onsite: "onsite" };

function itemJob(slug: string, i: Item): Job {
  const place = clean(i.city?.cityName);
  const workplace = WORKPLACE[clean(i.workplaceType)?.toLowerCase() ?? ""] ?? null;
  return {
    id: String(i.id),
    title: i.title.trim(),
    url: `${companyUrl(slug)}/${i.idParam}`,
    ...emptyJob(),
    location: unique([place, i.city?.countryName]).join(", ") || null,
    locations: place ? [place] : [],
    country: clean(i.country?.iso3166)?.toUpperCase() ?? null,
    remote: workplace === null ? null : workplace === "remote",
    workplaceType: workplace,
    team: clean(i.category?.name),
    ...employmentOf(i.employmentType?.name),
  };
}

export function boardOf(slug: string, name: string | null, items: Item[]): Board {
  const jobs: Job[] = [];
  for (const i of items) if (!jobs.some((j) => j.id === String(i.id))) jobs.push(itemJob(slug, i));
  return { company: { slug, name, url: companyUrl(slug) }, total: jobs.length, jobs };
}

/** One job with its description, dates, language and published pay (JOIN gives amounts in cents). */
export function jobOf(slug: string, p: JobPage): Job {
  const j = p.data.pageData.job;
  const cents = (m: z.infer<typeof money>) => (typeof m?.amount === "number" ? m.amount / 100 : null);
  const html = clean(j.description);
  return {
    ...itemJob(slug, j),
    ...employmentOf(j.employmentType?.googleType, j.employmentType?.name),
    salary: salaryOf({ min: cents(j.salaryAmountFrom), max: cents(j.salaryAmountTo), currency: j.salaryAmountFrom?.currency ?? j.salaryAmountTo?.currency, period: periodOf(j.salaryFrequency) }),
    postedAt: isoOf(j.createdAt),
    updatedAt: isoOf(j.updatedAt),
    descriptionHtml: html,
    descriptionText: textOf(html),
    language: clean(j.language?.iso6391),
  };
}

/** The pause between two pages of one company. */
export const timing = { pauseMs: 1000 };
