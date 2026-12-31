// Oracle Taleo's public career sections (<tenant>.taleo.net/careersection/<section>/): the job search page (its portal
// number and column headers), the search its page POSTs, a job's page, and their mapping into Job.
import { z } from "zod";
import { inputFailure } from "../runtime/command";
import { Failure } from "../runtime/envelope";
import { clean, emptyJob, employmentOf, textOf, unique, type Job } from "./job";
import { SECTIONS } from "./sections";

export const sectionName = z
  .string()
  .max(80)
  .regex(/^(?!\.\.?$)[A-Za-z0-9_.+-]+$/, "a career section has only letters, digits, dots, dashes and underscores");

/** The jobsearch page: every script's text (the portal number is in one), the table's headers and the title. */
export const searchPage = z
  .object({ scripts: z.array(z.string().nullable()), headers: z.array(z.string().nullable()), title: z.string().nullable() })
  // a page running the faceted job search must name its portal: else the layout changed
  .refine((p) => !p.scripts.some((s) => s?.includes("fs/FacetedSearchSettings")) || portalOf(p) !== null, { path: ["scripts"], message: "no portalNo" });
export type SearchPage = z.infer<typeof searchPage>;

export const searchPageFields = {
  scripts: { css: "script", all: true },
  headers: { css: "table#jobs thead th", all: true },
  title: "title",
} as const;

const inScripts = (p: { scripts: (string | null)[] }, re: RegExp) => p.scripts.map((s) => re.exec(s ?? "")?.[1]).find((v) => v !== undefined) ?? null;
export const portalOf = (p: { scripts: (string | null)[] }) => inScripts(p, /\bportalNo:\s*'(\d+)'/);
/** The section the page belongs to, which a redirect to the default section does not otherwise tell. */
export const codeOf = (p: { scripts: (string | null)[] }) => inScripts(p, /\burlCode:\s*'([A-Za-z0-9_.+-]+)'/);

export const searchResult = z.object({
  careerSectionUnAvailable: z.boolean().nullish(),
  pagingData: z.object({ totalCount: z.number(), pageSize: z.number().int().positive() }),
  requisitionList: z.array(
    z.object({
      jobId: z.string().min(1),
      contestNo: z.string().nullish(),
      column: z.array(z.string().nullable()),
      linkedColumn: z.number().int().nullish(),
      locationsColumns: z.array(z.number().int()).nullish(),
    }),
  ),
});
/** Some sections answer the search with their "Career Section Unavailable" page instead. */
export const unavailable = z.string().regex(/<title>Career Section Unavailable/);
export type Requisition = z.infer<typeof searchResult>["requisitionList"][number];

/** A job's page: its title, the values its script holds (in a hidden field), or the note that the job is gone. */
export const jobPage = z
  .object({ title: z.string().nullable(), history: z.string().nullable(), gone: z.string().nullable(), pageTitle: z.string().nullable() })
  .refine((p) => p.history !== null || p.gone !== null || /unavailable/i.test(p.pageTitle ?? ""), { path: ["history"], message: "no job data" });

export type Company = { tenant: string; section: string | null; slug: string };

/** A tenant, `tenant:section`, or a careers link (https://<tenant>.taleo.net/careersection/<section>/jobsearch.ftl). */
export function companyOf(company: string): Company {
  const value = company.trim();
  const link = /^(?:https?:\/\/)?([a-z0-9-]+)\.taleo\.net(?::443)?(?:\/careersection(?:\/(?![^/?#]*\.(?:ftl|jsf))([A-Za-z0-9_.+-]+))?)?(?:[/?#]|$)/i.exec(value);
  const [tenant, section] = link ? [link[1]!, link[2] === "rest" ? undefined : link[2]] : (value.split(/:(.*)/s) as [string, string | undefined]);
  const t = tenant.toLowerCase();
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(t)) inputFailure(`"${value}" is no Taleo company: give a tenant (who), tenant:section (who:ex) or a careers link.`);
  if (section !== undefined && !sectionName.safeParse(section).success) inputFailure(`"${section}" is no Taleo career section name.`);
  return { tenant: t, section: section ?? null, slug: section === undefined ? t : `${t}:${section}` };
}

export const hostOf = (tenant: string) => `${tenant}.taleo.net`;
export const searchUrl = (tenant: string, section: string | null) => `https://${hostOf(tenant)}/careersection/${section ? `${section}/` : ""}jobsearch.ftl`;
export const jobUrl = (tenant: string, section: string, id: string) => `https://${hostOf(tenant)}/careersection/${section}/jobdetail.ftl?job=${id}&lang=en`;

/** The extra sections a company named without one is read over. */
export const knownSections = (tenant: string) => SECTIONS[tenant] ?? [];

/** A tenant Taleo does not know has no address; a section that moved away redirects elsewhere: the user's input. */
export const noSection = <T>(p: Promise<T>, message: string): Promise<T> =>
  p.catch((e) => {
    if (e instanceof Failure && e.kind === "drift" && /:http::(30\d|404)$/.test(e.fingerprint ?? "")) inputFailure(message);
    if (e instanceof Failure && e.kind === "network" && /ENOTFOUND|getaddrinfo|DNS|resolve/i.test(e.message)) inputFailure(message);
    throw e;
  });

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** The date of "Dec 30, 2026", "Dec 30, 2026, 7:16:36 PM" or "12/Jan/2027"; null for anything else. */
export function dateOf(value: unknown): string | null {
  const s = clean(value) ?? "";
  const us = /^([A-Za-z]{3})[a-z]* (\d{1,2}), (\d{4})\b/.exec(s);
  const eu = /^(\d{1,2})[/ -]([A-Za-z]{3})[a-z]*[/ -](\d{4})\b/.exec(s);
  const [day, month, year] = us ? [us[2]!, us[1]!, us[3]!] : eu ? [eu[1]!, eu[2]!, eu[3]!] : [];
  const m = MONTHS.indexOf(month?.toLowerCase() ?? "") + 1;
  return m && day && year ? `${year}-${String(m).padStart(2, "0")}-${day.padStart(2, "0")}` : null;
}

/** A location cell: a JSON array of places ('["India-New Delhi"]'), or the place itself. */
function placesOf(cell: string | null | undefined): string[] {
  const s = clean(cell);
  if (s === null) return [];
  if (s.startsWith("[")) {
    try {
      const v = JSON.parse(s);
      if (Array.isArray(v)) return unique(v);
    } catch {
      // not JSON: a place that happens to start with a bracket
    }
  }
  return [s];
}

/** The table's headers that name the columns, in order (the icon and action headers name none). */
export const columnNames = (p: SearchPage) => p.headers.map((h) => h?.trim() ?? "").filter((h) => !/^(icons|actions)$/i.test(h));

export function jobOf(tenant: string, section: string, names: string[], r: Requisition): Job {
  // headers that do not line up with the columns name nothing
  const at = (re: RegExp) => (names.length === r.column.length ? r.column[names.findIndex((n) => re.test(n))] : undefined);
  const marked = (r.locationsColumns ?? []).flatMap((i) => placesOf(r.column[i]));
  const locations = unique(marked.length ? marked : placesOf(at(/location/i)));
  const url = jobUrl(tenant, section, r.jobId);
  return {
    id: r.jobId,
    title: (r.column[r.linkedColumn ?? 0] ?? "").trim(),
    url,
    ...emptyJob(),
    applyUrl: url,
    location: locations[0] ?? null,
    locations,
    department: clean(at(/job field|organization|department|business unit|school|function/i)),
    ...employmentOf(at(/schedule|employment|job type|work type/i)),
    postedAt: dateOf(at(/posting date|date posted|posted/i)),
    applicationDeadline: dateOf(at(/closing|unposting|deadline|apply by/i)),
    requisitionId: clean(r.contestNo),
  };
}

/** A rich-text value of the job page: percent-encoded HTML after "!*!", with ":" and "\" escaped by a backslash. */
function richText(value: string): string {
  const raw = value.slice(3).replace(/%(?![0-9a-f]{2})/gi, "%25");
  let html: string;
  try {
    html = decodeURIComponent(raw);
  } catch {
    html = unescape(raw); // bytes that are no UTF-8
  }
  return html.replace(/\\([:\\])/g, "$1");
}

/** The job's description: the rich-text values of its page, each once. */
export function descriptionOf(history: string): string | null {
  return clean(unique(history.split("!|!").filter((v) => v.startsWith("!*!")).map(richText)).join("\n"));
}

/** The job page's og:title as text: Taleo percent-encodes it ("PEIMS %26 Enrollment" for "PEIMS & Enrollment"). */
export function titleOf(raw: string): string {
  try {
    return decodeURIComponent(raw).trim();
  } catch {
    return raw.trim(); // a lone "%" that is no escape: the title as written
  }
}

export function shownJobOf(tenant: string, section: string, id: string, title: string, history: string): Job {
  const html = descriptionOf(history);
  const url = jobUrl(tenant, section, id);
  return { id, title: titleOf(title), url, ...emptyJob(), applyUrl: url, descriptionHtml: html, descriptionText: textOf(html) };
}
