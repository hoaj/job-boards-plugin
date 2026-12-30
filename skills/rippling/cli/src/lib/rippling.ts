// Rippling's public job board API (api.rippling.com/platform/api/ats/v1/board/<company>/jobs): its answers, and their
// mapping into Job. The list has one row per job and place; a job's own answer adds its description, type, date and pay.
import { z } from "zod";
import { clean, emptyJob, employmentOf, isoOf, periodOf, salaryOf, textOf, unique, type Board, type Job } from "./job";

const text = z.string().nullish();
const labelled = z.object({ label: text, id: text }).nullish();

const row = z.object({ uuid: z.string().min(1), name: z.string(), url: z.string().min(1), department: labelled, workLocation: labelled });
export const jobs = z.array(row);
export type Rows = z.infer<typeof jobs>;

export const job = z.object({
  uuid: z.string().min(1),
  name: z.string(),
  url: z.string().min(1),
  companyName: text,
  description: z.record(z.string(), z.string().nullish()).nullish(),
  workLocations: z.array(z.string()).nullish(),
  department: z.object({ name: text }).nullish(),
  employmentType: labelled,
  createdOn: text,
  payRangeDetails: z
    .array(z.object({ currency: text, frequency: text, rangeStart: z.number().nullish(), rangeEnd: z.number().nullish(), isRemote: z.boolean().nullish() }))
    .nullish(),
});
export type Detail = z.infer<typeof job>;

/** A company slug from a board link (ats.rippling.com/<slug>/jobs, with or without a language segment), or the slug as given. */
export function slugOf(company: string): string {
  const m = /^(?:https?:\/\/)?ats\.rippling\.com\/(?:[a-z]{2}(?:-[a-z0-9]{2,3})?\/(?!jobs(?:[/?#]|$)))?([^/?#]+)/i.exec(company.trim());
  return (m ? m[1]! : company.trim()).toLowerCase();
}

export const boardUrl = (slug: string) => `https://ats.rippling.com/${slug}/jobs`;

/** The board's jobs, each once with every place its rows give. */
export function boardOf(slug: string, rows: Rows): Board {
  const byId = new Map<string, Job>();
  for (const r of rows) {
    const place = clean(r.workLocation?.label);
    const seen = byId.get(r.uuid);
    if (seen) {
      if (place && !seen.locations.includes(place)) seen.locations.push(place);
      continue;
    }
    byId.set(r.uuid, { id: r.uuid, title: r.name.trim(), url: r.url, ...emptyJob(), applyUrl: r.url, location: place, locations: place ? [place] : [], department: clean(r.department?.label) });
  }
  const list = [...byId.values()];
  return { company: { slug, name: null, url: boardUrl(slug) }, total: list.length, jobs: list };
}

/** One job with its description (the company's part, then the role's), employment type, date and first pay range. */
export function jobOf(d: Detail): Job {
  const locations = unique(d.workLocations ?? []);
  const pay = d.payRangeDetails?.[0];
  const html = clean(Object.values(d.description ?? {}).filter((s) => clean(s)).join(""));
  const remote = pay?.isRemote === true ? true : null;
  return {
    id: d.uuid,
    title: d.name.trim(),
    url: d.url,
    ...emptyJob(),
    applyUrl: d.url,
    location: locations[0] ?? null,
    locations,
    remote,
    workplaceType: remote ? "remote" : null,
    department: clean(d.department?.name),
    ...employmentOf(d.employmentType?.id ?? d.employmentType?.label),
    salary: pay ? salaryOf({ min: pay.rangeStart, max: pay.rangeEnd, currency: pay.currency, period: periodOf(pay.frequency) }) : null,
    postedAt: isoOf(d.createdOn),
    descriptionHtml: html,
    descriptionText: textOf(html),
  };
}
