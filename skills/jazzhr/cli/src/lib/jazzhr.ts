// JazzHR's public XML job feed (app.jazz.co/feeds/export/jobs/<company>): its parsed answer, and its mapping into Job.
import { z } from "zod";
import { clean, emptyJob, employmentOf, textOf, unique, type Board, type Job } from "./job";

const text = z.string().nullish();

/** The feed's tags that are lists even when a feed holds one (fast-xml-parser's isArray, by path). */
export const ARRAYS = ["jobs.job"];

const job = z.object({
  id: z.string().min(1),
  internalcode: text,
  title: z.string(),
  department: text,
  url: z.string().min(1),
  city: text,
  state: text,
  country: text,
  type: text,
  description: text,
});
type FeedJob = z.infer<typeof job>;

// A company with no open job still answers <jobs> with its name and no <job>.
export const feed = z.object({ jobs: z.object({ company: text, job: z.array(job).nullish() }) });
export type Feed = z.infer<typeof feed>;

/** A company slug from a jobs page link (<slug>.applytojob.com), lowercased, or the slug as given. */
export function slugOf(company: string): string {
  const m = /^(?:https?:\/\/)?([a-z0-9-]+)\.applytojob\.com(?:[/?#]|$)/i.exec(company.trim());
  return (m ? m[1]! : company.trim()).toLowerCase();
}

export const boardUrl = (slug: string) => `https://${slug}.applytojob.com`;

/** "City, ST" (the state when it is no part of the city already), or null. */
function placeOf(j: FeedJob): string | null {
  const parts = unique([j.city, j.state]);
  return parts.length ? parts.join(", ") : null;
}

export function jobOf(j: FeedJob, details: boolean): Job {
  const location = placeOf(j);
  const html = details ? clean(j.description) : null;
  return {
    id: j.id,
    title: j.title.trim(),
    url: j.url,
    ...emptyJob(),
    applyUrl: j.url,
    location,
    locations: location ? [location] : [],
    country: clean(j.country),
    department: clean(j.department),
    ...employmentOf(j.type),
    descriptionHtml: html,
    descriptionText: textOf(html),
    requisitionId: clean(j.internalcode),
  };
}

export function boardOf(slug: string, f: Feed, details: boolean): Board {
  const jobs = (f.jobs.job ?? []).map((j) => jobOf(j, details));
  return { company: { slug, name: clean(f.jobs.company), url: boardUrl(slug) }, total: jobs.length, jobs };
}
