// The job every skill of job-boards prints, and the helpers that build it. Each skill is its own package, so this
// file is copied into every skill's src/lib/; the plugin's tests/job-shape.test.ts fails when the copies differ.
import { z } from "zod";
import { inputFailure } from "../runtime/command";
import { Failure } from "../runtime/envelope";

export const EMPLOYMENT_TYPES = ["full-time", "part-time", "contract", "temporary", "internship"] as const;
export const PERIODS = ["year", "month", "week", "day", "hour"] as const;
export const WORKPLACES = ["remote", "hybrid", "onsite"] as const;

export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
export type Period = (typeof PERIODS)[number];
export type Workplace = (typeof WORKPLACES)[number];

const text = z.string().nullable();

export const salaryOut = z.object({
  min: z.number().nullable(),
  max: z.number().nullable(),
  currency: text,
  period: z.enum(PERIODS).nullable(),
  text,
});
export type Salary = z.infer<typeof salaryOut>;

export const jobOut = z.object({
  id: z.string().min(1),
  title: z.string(),
  url: z.string().min(1),
  applyUrl: text,
  location: text,
  locations: z.array(z.string()),
  // as the ATS gives it: ISO-2 (Lever, Workable, Recruitee) or a name (Ashby); null for Greenhouse and Personio
  country: text,
  remote: z.boolean().nullable(),
  workplaceType: z.enum(WORKPLACES).nullable(),
  department: text,
  team: text,
  employmentType: z.enum(EMPLOYMENT_TYPES).nullable(),
  employmentTypeText: text,
  salary: salaryOut.nullable(),
  postedAt: text,
  updatedAt: text,
  applicationDeadline: text,
  descriptionHtml: text,
  descriptionText: text,
  language: text,
  requisitionId: text,
});
export type Job = z.infer<typeof jobOut>;

export const boardOut = z.object({
  company: z.object({ slug: z.string().min(1), name: text, url: z.string().min(1) }),
  total: z.number(),
  jobs: z.array(jobOut),
});
export type Board = z.infer<typeof boardOut>;

/** Fields a job lacks unless the ATS gives them; each skill spreads this and sets what it has. */
export const emptyJob = (): Omit<Job, "id" | "title" | "url"> => ({
  applyUrl: null,
  location: null,
  locations: [],
  country: null,
  remote: null,
  workplaceType: null,
  department: null,
  team: null,
  employmentType: null,
  employmentTypeText: null,
  salary: null,
  postedAt: null,
  updatedAt: null,
  applicationDeadline: null,
  descriptionHtml: null,
  descriptionText: null,
  language: null,
  requisitionId: null,
});

/** A trimmed string, or null when there is none. */
export const clean = (s: unknown): string | null => (typeof s === "string" && s.trim() !== "" ? s.trim() : null);

/** The non-empty strings, trimmed, each once, in order. */
export function unique(values: unknown[]): string[] {
  const out: string[] = [];
  for (const v of values) {
    const s = clean(v);
    if (s !== null && !out.includes(s)) out.push(s);
  }
  return out;
}

/** The enum for each ATS's employment words (Lever's free text, Ashby's FullTime, Recruitee's fulltime_permanent, Personio's permanent + full-time). */
export function employmentOf(...words: unknown[]): { employmentType: EmploymentType | null; employmentTypeText: string | null } {
  const raw = unique(words).join(", ");
  const w = raw.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return { employmentType: null, employmentTypeText: null };
  const type: EmploymentType | null = /intern|trainee|apprentic|praktik|ausbildung/.test(w)
    ? "internship"
    : /contract|freelanc|selfemployed/.test(w)
      ? "contract"
      : w.includes("full") && /part|teilzeit/.test(w)
        ? "full-time" // "full-or-part-time": the job can be had full time
        : /parttime|teilzeit|workingstudent|werkstudent|minijob/.test(w)
          ? "part-time"
          : /fulltime|vollzeit/.test(w)
            ? "full-time"
            : /temporary|^temp|fixedterm|seasonal|befristet/.test(w)
              ? "temporary"
              : /permanent|regular|unbefristet/.test(w)
                ? "full-time"
                : null;
  return { employmentType: type, employmentTypeText: raw };
}

/** The pay period a label names ("Annual Salary:", "1 YEAR", "per-year-salary", "hourly"); null when it names none. */
export function periodOf(label: unknown): Period | null {
  const s = typeof label === "string" ? label.toLowerCase() : "";
  if (/year|annual|jahr|\bpa\b|p\.a\./.test(s)) return "year";
  if (/month|monat/.test(s)) return "month";
  if (/week|woche/.test(s)) return "week";
  if (/\bday\b|daily|per-day|1 day|\btag/.test(s)) return "day";
  if (/hour|stunde/.test(s)) return "hour";
  return null;
}

/** A salary, or null when it has neither a figure nor a text. */
export function salaryOf(s: { min?: unknown; max?: unknown; currency?: unknown; period?: Period | null; text?: unknown }): Salary | null {
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);
  const out: Salary = { min: num(s.min), max: num(s.max), currency: clean(s.currency)?.toUpperCase() ?? null, period: s.period ?? null, text: clean(s.text) };
  return out.min === null && out.max === null && out.text === null ? null : out;
}

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", hellip: "…", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", euro: "€", bull: "•", middot: "·", shy: "", zwj: "", zwnj: "" };

/** HTML entities decoded once (`&lt;p&gt;` is `<p>`, `&amp;lt;` is `&lt;`). */
export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : m;
    }
    return NAMED[e.toLowerCase()] ?? m;
  });
}

/** An HTML description as plain text: block tags become line breaks, list items get a dash, entities are decoded. */
export function textOf(html: string | null | undefined): string | null {
  if (!html) return null;
  const t = decodeEntities(
    html
      .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<li[^>]*>/gi, "\n- ")
      .replace(/<\/(p|div|ul|ol|h[1-6]|tr|section|article|header|footer|blockquote)>/gi, "\n")
      .replace(/<(p|div|ul|ol|h[1-6]|tr|section|article|blockquote)(\s[^>]*)?>/gi, "\n")
      .replace(/<[^>]+>/g, ""),
  )
    .split("\n")
    .map((l) => l.replace(/[ \t\u00a0]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return t || null;
}

/** A time as ISO 8601: epoch milliseconds, "2026-12-15 10:26:39 UTC" and offsets become UTC; a bare date stays a date. */
export function isoOf(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) return new Date(value).toISOString();
  const s = clean(value);
  if (s === null) return null;
  if (/^\d{4}-\d\d-\d\d$/.test(s)) return s;
  const utc = /^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d(?::\d\d(?:\.\d+)?)?) ?UTC$/.exec(s);
  const d = new Date(utc ? `${utc[1]}T${utc[2]}Z` : s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** A company's slug as a host label or path segment: lowercase letters, digits and dashes (the hosts a skill may call). */
export const hostLabel = z
  .string()
  .min(1)
  .max(63)
  .regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/, "a company slug has only lowercase letters, digits and dashes");

/** Runs a call whose 404 means the company the user named has no board on this ATS (exit 2), not that the site changed. */
export async function notFound<T>(p: Promise<T>, message: string): Promise<T> {
  try {
    return await p;
  } catch (e) {
    if (e instanceof Failure && e.kind === "drift" && e.fingerprint?.endsWith(":http::404")) inputFailure(message);
    throw e;
  }
}

/** The company slug `pattern` captures in a board link (URL-decoded), or the value itself when it is no such link. */
export function segmentAfter(value: string, pattern: RegExp): string {
  const v = value.trim();
  const m = pattern.exec(v);
  if (!m) return v;
  try {
    return decodeURIComponent(m[1]!);
  } catch {
    return m[1]!;
  }
}
