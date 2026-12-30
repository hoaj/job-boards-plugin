// Recruitee's public careers site API (<company>.recruitee.com/api/offers/): its answer, and its mapping into Job.
import { z } from "zod";
import { inputFailure } from "../runtime/command";
import { Failure } from "../runtime/envelope";
import { clean, emptyJob, employmentOf, isoOf, periodOf, salaryOf, textOf, unique, type Board, type Job, type Workplace } from "./job";

const text = z.string().nullish();
const amount = z.union([z.number(), z.string()]).nullish();

export const offers = z.object({
  offers: z.array(
    z.object({
      id: z.number(),
      title: z.string(),
      careers_url: z.string().min(1),
      careers_apply_url: text,
      company_name: text,
      location: text,
      locations: z.array(z.object({ city: text, state: text, country: text, country_code: text })).nullish(),
      country_code: text,
      remote: z.boolean().nullish(),
      hybrid: z.boolean().nullish(),
      on_site: z.boolean().nullish(),
      employment_type_code: text,
      department: text,
      published_at: text,
      updated_at: text,
      close_at: text,
      salary: z.object({ min: amount, max: amount, period: text, currency: text }).nullish(),
      description: text,
      requirements: text,
    }),
  ),
});
type Offer = z.infer<typeof offers>["offers"][number];

/** A company slug from a careers site link (<slug>.recruitee.com), lowercased, or the slug as given. */
export function slugOf(company: string): string {
  const m = /^(?:https?:\/\/)?([a-z0-9-]+)\.recruitee\.com(?:[/?#]|$)/i.exec(company.trim());
  return (m && !["www", "app", "api"].includes(m[1]!.toLowerCase()) ? m[1]! : company.trim()).toLowerCase();
}

export const hostOf = (company: string) => `${company}.recruitee.com`;

const place = (parts: unknown[]) => unique(parts).join(", ") || null;
const num = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : null);

export function jobOf(o: Offer, details: boolean): Job {
  const locations = unique(o.locations?.length ? o.locations.map((l) => place([l.city, l.state, l.country])) : [o.location]);
  const workplaceType: Workplace | null = o.remote ? "remote" : o.hybrid ? "hybrid" : o.on_site ? "onsite" : null;
  const html = details ? clean(`${o.description ?? ""}${o.requirements ?? ""}`) : null;
  const s = o.salary;
  return {
    id: String(o.id),
    title: o.title.trim(),
    url: o.careers_url,
    ...emptyJob(),
    applyUrl: clean(o.careers_apply_url),
    location: clean(o.location) ?? locations[0] ?? null,
    locations,
    country: clean(o.country_code),
    remote: workplaceType === null ? null : workplaceType === "remote",
    workplaceType,
    department: clean(o.department),
    ...employmentOf(o.employment_type_code),
    salary: s ? salaryOf({ min: num(s.min), max: num(s.max), currency: s.currency, period: periodOf(s.period), text: null }) : null,
    postedAt: isoOf(o.published_at),
    updatedAt: isoOf(o.updated_at),
    applicationDeadline: isoOf(o.close_at),
    descriptionHtml: html,
    descriptionText: textOf(html),
  };
}

export function boardOf(slug: string, r: z.infer<typeof offers>, details: boolean): Board {
  const jobs = r.offers.map((o) => jobOf(o, details));
  return { company: { slug, name: clean(r.offers[0]?.company_name), url: `https://${hostOf(slug)}` }, total: jobs.length, jobs };
}

/** Recruitee's own hosts that answer like no careers site at all (app: its sign-in page; auth: 406). */
export const RESERVED = ["app", "auth"];

/**
 * Runs a call whose refusals mean the user named no company's careers site, not that Recruitee changed (exit 2): the 403
 * "Public API disabled", and a redirect off recruitee.com's company hosts (www, blog and marketplace go to Recruitee's
 * own site; a company that left Recruitee goes to its own domain). A real change still shows in the daily check on bunq.
 */
export async function asInput<T>(p: Promise<T>, slug: string): Promise<T> {
  try {
    return await p;
  } catch (e) {
    if (e instanceof Failure && e.kind === "drift") {
      const fp = e.fingerprint ?? "";
      if (/:auth::40[13]$/.test(fp)) inputFailure("this company turned off Recruitee's public job list.");
      if (/:http::30\d$/.test(fp)) inputFailure(`${slug}.recruitee.com is no company's careers site on Recruitee: it sends visitors elsewhere.`);
    }
    throw e;
  }
}
