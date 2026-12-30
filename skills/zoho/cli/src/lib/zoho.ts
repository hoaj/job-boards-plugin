// Zoho Recruit's public careers page (<company>.zohorecruit.com/jobs/Careers): the jobs as JSON in a hidden input, and
// their mapping into Job.
import { z } from "zod";
import { clean, emptyJob, employmentOf, isoOf, textOf, unique, type Board, type Job } from "./job";

const text = z.string().nullish();

const opening = z.object({
  id: z.string().min(1),
  Posting_Title: text,
  Job_Opening_Name: text,
  City: text,
  State: text,
  Country: text,
  Remote_Job: z.boolean().nullish(),
  Job_Type: text,
  Industry: text,
  Date_Opened: text,
  Job_Description: text,
  Publish: z.boolean().nullish(),
});
type Opening = z.infer<typeof opening>;

/** The jobs input's text as JSON, or the text itself (then no array: Drift). */
const fromJson = (v: unknown) => {
  if (typeof v !== "string") return v;
  try {
    return JSON.parse(v) as unknown;
  } catch {
    return v;
  }
};

/** The page: the jobs input's JSON, or the error block of an address with no careers site. */
export const page = z
  .object({ jobs: z.preprocess(fromJson, z.array(opening).nullable()), error: z.string().nullable() })
  .refine((p) => p.jobs !== null || p.error !== null, { message: "neither the jobs nor an error block", path: ["jobs"] });
export type Page = z.infer<typeof page>;

/** A company slug from a careers site link (<slug>.zohorecruit.com), lowercased, or the slug as given. */
export function slugOf(company: string): string {
  const m = /^(?:https?:\/\/)?([a-z0-9-]+)\.zohorecruit\.com(?:[/?#]|$)/i.exec(company.trim());
  return (m ? m[1]! : company.trim()).toLowerCase();
}

/** The most jobs a careers page holds: larger boards are cut there (three of 864 companies, 2026-12-30). */
export const PAGE_CAP = 750;

export const hostOf = (company: string) => `${company}.zohorecruit.com`;

export function jobOf(slug: string, o: Opening, details: boolean): Job {
  const url = `https://${hostOf(slug)}/jobs/Careers/${o.id}`;
  const location = unique([o.City, o.State, o.Country]).join(", ") || null;
  const remote = o.Remote_Job ?? null;
  const html = details ? clean(o.Job_Description) : null;
  return {
    id: o.id,
    title: (clean(o.Posting_Title) ?? clean(o.Job_Opening_Name) ?? "").trim(),
    url,
    ...emptyJob(),
    applyUrl: url,
    location,
    locations: location ? [location] : [],
    country: clean(o.Country),
    remote,
    workplaceType: remote ? "remote" : null,
    team: clean(o.Industry),
    ...employmentOf(o.Job_Type),
    postedAt: isoOf(o.Date_Opened),
    descriptionHtml: html,
    descriptionText: textOf(html),
  };
}

export function boardOf(slug: string, list: Opening[], details: boolean): Board {
  const jobs = list.filter((o) => o.Publish !== false).map((o) => jobOf(slug, o, details));
  return { company: { slug, name: null, url: `https://${hostOf(slug)}/jobs/Careers` }, total: jobs.length, jobs };
}
