// Breezy HR's public list of open positions (<company>.breezy.hr/json): its answer, and its mapping into Job.
import { z } from "zod";
import { clean, emptyJob, employmentOf, isoOf, salaryOf, unique, type Board, type Job } from "./job";

const text = z.string().nullish();
const location = z.object({ name: text, country: z.object({ id: text }).nullish(), is_remote: z.boolean().nullish() });

const position = z.object({
  id: z.string().min(1),
  name: z.string(),
  url: z.string().min(1),
  published_date: text,
  type: z.object({ name: text }).nullish(),
  location: location.nullish(),
  locations: z.array(location).nullish(),
  department: text,
  salary: text,
});
type Position = z.infer<typeof position>;

export const feed = z.array(position);
export type Feed = z.infer<typeof feed>;

/** A company slug from a careers site link (<slug>.breezy.hr), lowercased, or the slug as given. */
export function slugOf(company: string): string {
  const m = /^(?:https?:\/\/)?([a-z0-9-]+)\.breezy\.hr(?:[/?#]|$)/i.exec(company.trim());
  return (m ? m[1]! : company.trim()).toLowerCase();
}

export const hostOf = (company: string) => `${company}.breezy.hr`;

export function jobOf(p: Position): Job {
  const all = p.locations?.length ? p.locations : p.location ? [p.location] : [];
  const remote = p.location?.is_remote ?? null;
  return {
    id: p.id,
    title: p.name.trim(),
    url: p.url,
    ...emptyJob(),
    applyUrl: p.url,
    location: clean(p.location?.name),
    locations: unique(all.map((l) => l.name)),
    country: clean(p.location?.country?.id)?.toUpperCase() ?? null,
    remote,
    workplaceType: remote ? "remote" : null,
    department: clean(p.department),
    ...employmentOf(p.type?.name),
    salary: salaryOf({ text: p.salary }),
    postedAt: isoOf(p.published_date),
  };
}

export function boardOf(slug: string, name: string | null, f: Feed): Board {
  const jobs = f.map(jobOf);
  return { company: { slug, name, url: `https://${hostOf(slug)}` }, total: jobs.length, jobs };
}
