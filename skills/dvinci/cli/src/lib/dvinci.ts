// d.vinci's public list of a company's job publications (<company>.dvinci-hr.com/jobPublication/list.json): its answer,
// and its mapping into Job. The list also names each opening's contact person; nothing here reads that.
import { z } from "zod";
import { clean, emptyJob, employmentOf, isoOf, textOf, unique, type Board, type Job } from "./job";

const text = z.string().nullish();
const named = z.object({ name: text, internalName: text });
const location = z.object({ name: text, country: z.object({ name: text, isoA2: text }).nullish() });

const publication = z.object({
  id: z.union([z.string().min(1), z.number()]),
  language: text,
  position: z.string(),
  // null where the company does not publish its job pages' address; the application form's stands in for it
  jobPublicationURL: text,
  applicationFormURL: text,
  startDate: text,
  endDate: text,
  introduction: text,
  tasks: text,
  profile: text,
  weOffer: text,
  closingText: text,
  jobOpening: z.object({
    reference: text,
    department: text,
    orgUnit: z.object({ name: text }).nullish(),
    locations: z.array(location).nullish(),
    workingTimes: z.array(named).nullish(),
    contractPeriod: named.nullish(),
    createdDate: text,
  }),
}).refine((p) => clean(p.jobPublicationURL) ?? clean(p.applicationFormURL), { message: "neither a job page nor an application form address", path: ["jobPublicationURL"] });
type Publication = z.infer<typeof publication>;

export const feed = z.array(publication);
export type Feed = z.infer<typeof feed>;

/** A company slug from a careers site link (<slug>.dvinci-hr.com), lowercased, or the slug as given. */
export function slugOf(company: string): string {
  const m = /^(?:https?:\/\/)?([a-z0-9-]+)\.dvinci-hr\.com(?:[/?#]|$)/i.exec(company.trim());
  return (m ? m[1]! : company.trim()).toLowerCase();
}

export const hostOf = (company: string) => `${company}.dvinci-hr.com`;

export function descriptionOf(p: Publication): string | null {
  return clean([p.introduction, p.tasks, p.profile, p.weOffer, p.closingText].map((s) => clean(s) ?? "").join(""));
}

export function jobOf(p: Publication, details: boolean): Job {
  const places = p.jobOpening.locations ?? [];
  const names = places.map((l) => unique([l.name, l.country?.name]).join(", "));
  const html = details ? descriptionOf(p) : null;
  const url = (clean(p.jobPublicationURL) ?? clean(p.applicationFormURL))!;
  return {
    id: String(p.id),
    title: p.position.trim(),
    url,
    ...emptyJob(),
    applyUrl: clean(p.applicationFormURL) ?? url,
    location: clean(names[0]),
    locations: unique(names),
    country: clean(places[0]?.country?.isoA2)?.toUpperCase() ?? null,
    department: clean(p.jobOpening.department),
    team: clean(p.jobOpening.orgUnit?.name),
    ...employmentOf(...(p.jobOpening.workingTimes ?? []).map((w) => w.internalName), p.jobOpening.contractPeriod?.internalName),
    postedAt: isoOf(p.startDate) ?? isoOf(p.jobOpening.createdDate),
    applicationDeadline: isoOf(p.endDate),
    descriptionHtml: html,
    descriptionText: textOf(html),
    language: clean(p.language),
    requisitionId: clean(p.jobOpening.reference),
  };
}

export function boardOf(slug: string, f: Feed, details: boolean): Board {
  const jobs: Job[] = [];
  for (const p of f) if (!jobs.some((j) => j.id === String(p.id))) jobs.push(jobOf(p, details));
  return { company: { slug, name: null, url: `https://${hostOf(slug)}` }, total: jobs.length, jobs };
}
