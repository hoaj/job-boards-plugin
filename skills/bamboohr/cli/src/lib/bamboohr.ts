// BambooHR's public careers pages (<company>.bamboohr.com/careers/list and /careers/<id>/detail): their answers, and their
// mapping into Job. The list has no description, date or pay; a job's detail adds them.
import { z } from "zod";
import { inputFailure } from "../runtime/command";
import { Failure } from "../runtime/envelope";
import { clean, emptyJob, employmentOf, isoOf, salaryOf, textOf, unique, type Board, type Job, type Workplace } from "./job";

const text = z.string().nullish();
const location = z.object({ city: text, state: text, addressCountry: text }).nullish();
const atsLocation = z.object({ country: text, state: text, province: text, city: text }).nullish();

const opening = {
  jobOpeningName: z.string(),
  departmentLabel: text,
  employmentStatusLabel: text,
  location,
  atsLocation,
  // "0" on site, "1" remote, "2" hybrid
  locationType: text,
};

export const openings = z.object({ result: z.array(z.object({ id: z.string().min(1), ...opening, isRemote: z.boolean().nullish() })) });
export type Openings = z.infer<typeof openings>;

export const detail = z.object({
  result: z.object({
    jobOpening: z.object({ ...opening, description: text, compensation: text, datePosted: text }),
  }),
});
export type Detail = z.infer<typeof detail>["result"]["jobOpening"];

/** A closed account redirects to /settings/account/expired.php, a page, on the company's own host. */
export const expired = z.string().regex(/id="trialExpiredRoot"/);

/** BambooHR's own hosts, which are no company's careers site. */
const RESERVED = ["www", "api", "help", "marketing", "app", "status", "documentation"];

/** A company slug from a careers site link (<slug>.bamboohr.com), lowercased, or the slug as given. */
export function slugOf(company: string): string {
  const m = /^(?:https?:\/\/)?([a-z0-9-]+)\.bamboohr\.com(?:[/?#]|$)/i.exec(company.trim());
  const slug = (m ? m[1]! : company.trim()).toLowerCase();
  if (RESERVED.includes(slug)) inputFailure(`"${slug}" is BambooHR's own site, not a company's careers site.`);
  return slug;
}

export const hostOf = (company: string) => `${company}.bamboohr.com`;
export const boardUrl = (company: string) => `https://${hostOf(company)}/careers`;

/** A company with no careers site is redirected to www.bamboohr.com or answers 401 or 404: the user's input. */
export const noBoard = <T>(p: Promise<T>, message: string): Promise<T> =>
  p.catch((e) => {
    if (e instanceof Failure && e.kind === "drift" && /:(http::(30\d|404)|auth::401)$/.test(e.fingerprint ?? "")) inputFailure(message);
    throw e;
  });

const WORKPLACE: Record<string, Workplace> = { "0": "onsite", "1": "remote", "2": "hybrid" };

type Listed = Openings["result"][number];

/** A job from a listed opening or a detail; `id` is not part of the detail's answer. */
export function jobOf(company: string, id: string, p: Omit<Listed, "id" | "isRemote"> & { isRemote?: boolean | null }): Job {
  const workplace = p.isRemote === true ? "remote" : (WORKPLACE[clean(p.locationType) ?? ""] ?? null);
  const country = clean(p.location?.addressCountry) ?? clean(p.atsLocation?.country);
  const city = clean(p.location?.city) ?? clean(p.atsLocation?.city);
  const state = clean(p.location?.state) ?? clean(p.atsLocation?.state) ?? clean(p.atsLocation?.province);
  const place = unique([city, state, country]).join(", ") || null;
  const url = `${boardUrl(company)}/${id}`;
  return {
    id,
    title: p.jobOpeningName.trim(),
    url,
    ...emptyJob(),
    applyUrl: url,
    location: place,
    locations: place ? [place] : [],
    country,
    remote: workplace === null ? null : workplace === "remote",
    workplaceType: workplace,
    department: clean(p.departmentLabel),
    ...employmentOf(p.employmentStatusLabel),
  };
}

export function boardOf(company: string, o: Openings): Board {
  const jobs = o.result.map((p) => jobOf(company, p.id, p));
  return { company: { slug: company, name: null, url: boardUrl(company) }, total: jobs.length, jobs };
}

/** One job with its description, date and published pay (a free text; "0.00" is none). */
export function shownJobOf(company: string, id: string, d: Detail): Job {
  const html = clean(d.description);
  const pay = clean(d.compensation);
  return {
    ...jobOf(company, id, d),
    postedAt: isoOf(d.datePosted),
    salary: pay && /[1-9]/.test(pay) ? salaryOf({ text: pay }) : null,
    descriptionHtml: html,
    descriptionText: textOf(html),
  };
}
