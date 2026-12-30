// Teamtailor's public RSS feed of a careers site's jobs (<company>.teamtailor.com/jobs.rss): its parsed answer, and its
// mapping into Job.
import { z } from "zod";
import { clean, emptyJob, isoOf, textOf, unique, type Board, type Job, type Workplace } from "./job";

const text = z.string().nullish();

/** The feed's tags that are lists even when a feed holds one (fast-xml-parser's isArray, by path). */
export const ARRAYS = ["rss.channel.item", "rss.channel.item.tt:locations.tt:location"];

const location = z.object({ "tt:name": text, "tt:city": text, "tt:country": text });
const item = z.object({
  title: z.string(),
  description: text,
  pubDate: text,
  link: z.string().min(1),
  guid: z.string().min(1),
  remoteStatus: text,
  // An empty <tt:locations/> parses as "".
  "tt:locations": z.union([z.literal(""), z.object({ "tt:location": z.array(location).nullish() })]).nullish(),
  "tt:department": text,
  "tt:division": text,
});
type Item = z.infer<typeof item>;

export const feed = z.object({ rss: z.object({ channel: z.object({ title: text, item: z.array(item).nullish() }) }) });
export type Feed = z.infer<typeof feed>;

/** Jobs per call: the most the feed gives. */
export const PAGE = 500;

/** A company slug from a careers site link (<slug>.teamtailor.com, also <slug>.na.teamtailor.com), lowercased, or as given. */
export function slugOf(company: string): string {
  const m = /^(?:https?:\/\/)?([a-z0-9-]+(?:\.[a-z0-9-]+)?)\.teamtailor\.com(?:[/?#]|$)/i.exec(company.trim());
  return (m ? m[1]! : company.trim()).toLowerCase();
}

export const hostOf = (company: string) => `${company}.teamtailor.com`;

// remoteStatus: fully, hybrid, temporary, onsite or none (no remote work stated).
const WORKPLACE: Record<string, Workplace> = { fully: "remote", remote: "remote", hybrid: "hybrid", onsite: "onsite" };

export function jobOf(i: Item, details: boolean): Job {
  const places = i["tt:locations"] ? (i["tt:locations"]["tt:location"] ?? []) : [];
  const names = places.map((l) => unique([l["tt:city"] ?? l["tt:name"], l["tt:country"]]).join(", "));
  const workplace = WORKPLACE[clean(i.remoteStatus)?.toLowerCase() ?? ""] ?? null;
  const html = details ? clean(i.description) : null;
  return {
    id: i.guid,
    title: i.title.trim(),
    url: i.link,
    ...emptyJob(),
    applyUrl: i.link,
    location: clean(names[0]),
    locations: unique(names),
    country: clean(places[0]?.["tt:country"]),
    remote: workplace === null ? null : workplace === "remote",
    workplaceType: workplace,
    department: clean(i["tt:department"]),
    team: clean(i["tt:division"]),
    postedAt: isoOf(i.pubDate),
    descriptionHtml: html,
    descriptionText: textOf(html),
  };
}

export function boardOf(slug: string, name: string | null, items: Item[], details: boolean): Board {
  const jobs: Job[] = [];
  for (const i of items) if (!jobs.some((j) => j.id === i.guid)) jobs.push(jobOf(i, details));
  return { company: { slug, name, url: `https://${hostOf(slug)}` }, total: jobs.length, jobs };
}

/** The pause between two pages of one company. */
export const timing = { pauseMs: 1000 };
