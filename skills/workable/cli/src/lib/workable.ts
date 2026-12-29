// Workable's public jobs widget API (apply.workable.com/api/v1/widget/accounts/<company>): its answer, and its mapping
// into Job.
import { z } from "zod";
import { clean, emptyJob, employmentOf, isoOf, segmentAfter, textOf, unique, type Board, type Job } from "./job";

const text = z.string().nullish();

export const account = z.object({
  name: text,
  jobs: z.array(
    z.object({
      shortcode: z.string().min(1),
      title: z.string(),
      url: z.string().min(1),
      application_url: text,
      code: text,
      employment_type: text,
      telecommuting: z.boolean().nullish(),
      department: text,
      published_on: text,
      created_at: text,
      country: text,
      city: text,
      state: text,
      locations: z
        .array(z.object({ country: text, countryCode: text, city: text, region: text, hidden: z.boolean().nullish() }))
        .nullish(),
      // details=true (--details)
      description: text,
    }),
  ),
});
type Posting = z.infer<typeof account>["jobs"][number];

/** A company slug from a board link (apply.workable.com/<slug>), or the slug as given. */
export const slugOf = (company: string) => segmentAfter(company, /^(?:https?:\/\/)?apply\.workable\.com\/(?!j\/|api\/)([A-Za-z0-9_-]+)/i);

const place = (parts: unknown[]) => unique(parts).join(", ") || null;

export function jobOf(p: Posting): Job {
  const shown = (p.locations ?? []).filter((l) => l.hidden !== true);
  const locations = unique(shown.length ? shown.map((l) => place([l.city, l.region, l.country])) : [place([p.city, p.state, p.country])]);
  const html = clean(p.description);
  return {
    id: p.shortcode,
    title: p.title.trim(),
    url: p.url,
    ...emptyJob(),
    applyUrl: clean(p.application_url),
    location: locations[0] ?? null,
    locations,
    country: clean(shown[0]?.countryCode) ?? clean(p.country),
    remote: p.telecommuting ? true : null,
    workplaceType: p.telecommuting ? "remote" : null,
    department: clean(p.department),
    ...employmentOf(p.employment_type),
    postedAt: isoOf(p.published_on ?? p.created_at),
    descriptionHtml: html,
    descriptionText: textOf(html),
    requisitionId: clean(p.code),
  };
}

export function boardOf(slug: string, r: z.infer<typeof account>): Board {
  const jobs = r.jobs.map(jobOf);
  return { company: { slug, name: clean(r.name), url: `https://apply.workable.com/${slug}` }, total: jobs.length, jobs };
}
