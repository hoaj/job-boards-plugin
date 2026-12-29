// Personio's public XML job feed (<company>.jobs.personio.de/xml): its parsed answer, and its mapping into Job.
import { z } from "zod";
import { clean, emptyJob, employmentOf, isoOf, textOf, unique, type Board, type Job } from "./job";

const text = z.string().nullish();

/** The feed's tags that are lists even when a feed holds one (fast-xml-parser's isArray, by path). */
export const ARRAYS = ["workzag-jobs.position", "workzag-jobs.position.jobDescriptions.jobDescription", "workzag-jobs.position.additionalOffices.office"];

const position = z.object({
  id: z.string().min(1),
  name: z.string(),
  subcompany: text,
  office: text,
  additionalOffices: z.union([z.literal(""), z.object({ office: z.array(z.string()).nullish() })]).nullish(),
  department: text,
  recruitingCategory: text,
  employmentType: text,
  schedule: text,
  createdAt: text,
  applyUrl: text,
  // an empty <jobDescriptions/> parses as ""; some feeds have the texts only in another language (?language=en)
  jobDescriptions: z.union([z.literal(""), z.object({ jobDescription: z.array(z.object({ name: text, value: text })).nullish() })]).nullish(),
});
type Position = z.infer<typeof position>;

// A feed with no open position is an empty <workzag-jobs/>, which parses as "".
export const feed = z.object({ "workzag-jobs": z.union([z.literal(""), z.object({ position: z.array(position).nullish() })]) });
export type Feed = z.infer<typeof feed>;

export const positionsOf = (f: Feed): Position[] => (f["workzag-jobs"] === "" ? [] : (f["workzag-jobs"].position ?? []));

/** A company slug from a jobs page link (<slug>.jobs.personio.de or .com), lowercased, or the slug as given. */
export function slugOf(company: string): string {
  const m = /^(?:https?:\/\/)?([a-z0-9-]+)\.jobs\.personio\.(?:de|com)(?:[/?#]|$)/i.exec(company.trim());
  return (m ? m[1]! : company.trim()).toLowerCase();
}

export const hostOf = (company: string) => `${company}.jobs.personio.de`;

/** The position's description sections as HTML (`<h3>name</h3>value`), or null when it has none. */
export function descriptionOf(p: Position): string | null {
  const sections = typeof p.jobDescriptions === "object" && p.jobDescriptions ? (p.jobDescriptions.jobDescription ?? []) : [];
  return clean(sections.map((d) => `${d.name ? `<h3>${d.name}</h3>` : ""}${d.value ?? ""}`).join(""));
}

export function jobOf(slug: string, p: Position, details: boolean, html: string | null = descriptionOf(p)): Job {
  const office = clean(p.office);
  const more = typeof p.additionalOffices === "object" && p.additionalOffices ? (p.additionalOffices.office ?? []) : [];
  const url = `https://${hostOf(slug)}/job/${p.id}`;
  const description = details ? html : null;
  return {
    id: p.id,
    title: p.name.trim(),
    url,
    ...emptyJob(),
    applyUrl: clean(p.applyUrl) ?? url,
    location: office,
    locations: unique([office, ...more]),
    department: clean(p.department),
    team: clean(p.recruitingCategory),
    ...employmentOf(p.employmentType, p.schedule),
    postedAt: isoOf(p.createdAt),
    descriptionHtml: description,
    descriptionText: textOf(description),
  };
}

/** The board; with `english`, the descriptions a position lacks in the default feed are taken from the English one by id. */
export function boardOf(slug: string, f: Feed, details: boolean, english?: Feed): Board {
  const positions = positionsOf(f);
  const en = new Map(english ? positionsOf(english).map((p) => [p.id, descriptionOf(p)]) : []);
  const jobs = positions.map((p) => jobOf(slug, p, details, descriptionOf(p) ?? en.get(p.id) ?? null));
  return { company: { slug, name: clean(positions[0]?.subcompany), url: `https://${hostOf(slug)}` }, total: jobs.length, jobs };
}

/** Whether a position has no description in this feed (then the English feed may have it). */
export const lacksDescription = (f: Feed) => positionsOf(f).some((p) => descriptionOf(p) === null);
