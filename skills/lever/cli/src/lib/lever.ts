// Lever's postings API (api.lever.co/v0/postings/<company>?mode=json, api.eu.lever.co for EU accounts): its answer,
// and its mapping into Job.
import { z } from "zod";
import { clean, emptyJob, employmentOf, isoOf, periodOf, salaryOf, textOf, unique, type Board, type Job, type Workplace } from "./job";

const text = z.string().nullish();

export const postings = z.array(
  z.object({
    id: z.string().min(1),
    text: z.string(),
    hostedUrl: z.string().min(1),
    applyUrl: text,
    categories: z
      .object({ commitment: text, location: text, team: text, department: text, allLocations: z.array(z.string()).nullish() })
      .nullish(),
    country: text,
    workplaceType: text,
    createdAt: z.number().nullish(),
    opening: text,
    description: text,
    descriptionBody: text,
    lists: z.array(z.object({ text: text, content: text })).nullish(),
    additional: text,
    salaryRange: z.object({ min: z.number().nullish(), max: z.number().nullish(), currency: text, interval: text }).nullish(),
    salaryDescription: text,
    salaryDescriptionPlain: text,
  }),
);
type Posting = z.infer<typeof postings>[number];

export type Region = "us" | "eu";

/** A company slug and its region from a board link (jobs.lever.co/<s>, jobs.eu.lever.co/<s>), or the slug as given. */
export function slugOf(company: string): { slug: string; region?: Region } {
  const m = /^(?:https?:\/\/)?jobs(\.eu)?\.lever\.co\/([A-Za-z0-9_.-]+)/i.exec(company.trim());
  if (!m) return { slug: company.trim() };
  return { slug: m[2]!, region: m[1] ? "eu" : "us" };
}

export const hostOf = (region: Region | undefined) => (region === "eu" ? "api.eu.lever.co" : "api.lever.co");

const WORKPLACE: Record<string, Workplace> = { remote: "remote", hybrid: "hybrid", onsite: "onsite", "on-site": "onsite" };

export function jobOf(p: Posting, details: boolean): Job {
  const c = p.categories ?? {};
  const location = clean(c.location);
  const workplaceType = WORKPLACE[(p.workplaceType ?? "").toLowerCase()] ?? null;
  const body = p.descriptionBody != null ? `${p.opening ?? ""}${p.descriptionBody}` : (p.description ?? "");
  const lists = (p.lists ?? []).map((l) => `<h3>${l.text ?? ""}</h3><ul>${l.content ?? ""}</ul>`).join("");
  const html = details ? clean(`${body}${lists}${p.additional ?? ""}`) : null;
  const s = p.salaryRange;
  return {
    id: p.id,
    title: p.text.trim(),
    url: p.hostedUrl,
    ...emptyJob(),
    applyUrl: clean(p.applyUrl),
    location,
    locations: unique(c.allLocations?.length ? c.allLocations : [location]),
    country: clean(p.country),
    remote: workplaceType === null ? null : workplaceType === "remote",
    workplaceType,
    department: clean(c.department),
    team: clean(c.team),
    ...employmentOf(c.commitment),
    salary: salaryOf({ min: s?.min, max: s?.max, currency: s?.currency, period: periodOf(s?.interval), text: p.salaryDescriptionPlain ?? p.salaryDescription }),
    postedAt: isoOf(p.createdAt),
    descriptionHtml: html,
    descriptionText: textOf(html),
  };
}

export function boardOf(slug: string, region: Region, r: z.infer<typeof postings>, details: boolean): Board {
  const jobs = r.map((p) => jobOf(p, details));
  return { company: { slug, name: null, url: `https://jobs${region === "eu" ? ".eu" : ""}.lever.co/${slug}` }, total: jobs.length, jobs };
}
