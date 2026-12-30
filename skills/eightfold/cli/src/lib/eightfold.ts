// Eightfold careers sites (<tenant>.eightfold.ai): the careers page that names the site's domain and API, the two job
// APIs its pages call (PCSX on newer sites, apply/v2 on older ones), and their mapping into Job.
import { z } from "zod";
import { clean, emptyJob, isoOf, textOf, unique, type Job, type Workplace } from "./job";

const text = z.string().nullish();
const id = z.union([z.number(), z.string()]).transform(String);
/** A company's own job number: a string on most tenants, a number on some. */
const ref = id.nullish();

/** The careers page: its domain (every API call names it), whether it runs PCSX, and its title. */
export const careers = z.object({
  branding: z.object({ domain: z.string().min(1) }),
  pcsx: z.string().nullable(),
  title: z.string().nullable(),
});
export type Careers = z.infer<typeof careers>;

const pcsxPosition = z.object({
  id,
  name: z.string(),
  locations: z.array(z.string()).nullish(),
  standardizedLocations: z.array(z.string()).nullish(),
  postedTs: z.number().nullish(),
  department: text,
  workLocationOption: text,
  atsJobId: ref,
  displayJobId: ref,
  positionUrl: text,
});
export type PcsxPosition = z.infer<typeof pcsxPosition>;

export const pcsxSearch = z.object({ data: z.object({ count: z.number(), positions: z.array(pcsxPosition) }) });
export type PcsxSearch = z.infer<typeof pcsxSearch>;

export const pcsxDetails = z.object({
  data: pcsxPosition.extend({
    jobDescription: text,
    publicUrl: text,
    efcustomTextTimeType: z.array(z.string()).nullish(),
    positionUserActions: z.object({ applyAction: z.object({ applyUrl: text }).nullish() }).nullish(),
  }),
});
export type PcsxDetails = z.infer<typeof pcsxDetails>;

const v2Position = z.object({
  id,
  name: z.string(),
  location: text,
  locations: z.array(z.string()).nullish(),
  department: text,
  business_unit: text,
  t_create: z.number().nullish(),
  t_update: z.number().nullish(),
  ats_job_id: ref,
  display_job_id: ref,
  work_location_option: text,
  canonicalPositionUrl: text,
  job_description: text,
});
export type V2Position = z.infer<typeof v2Position>;

export const v2Jobs = z.object({
  count: z.number(),
  positions: z.array(v2Position),
  branding: z.object({ companyName: text }).nullish(),
});
export type V2Jobs = z.infer<typeof v2Jobs>;
export const v2Job = v2Position;

/** A tenant from a careers site link (<tenant>.eightfold.ai/careers), lowercased, or the tenant as given. */
export function tenantOf(company: string): string {
  const m = /^(?:https?:\/\/)?([a-z0-9-]+)\.eightfold\.ai(?:[/?#]|$)/i.exec(company.trim());
  return (m ? m[1]! : company.trim()).toLowerCase();
}

export const hostOf = (tenant: string) => `${tenant}.eightfold.ai`;
export const siteUrl = (tenant: string) => `https://${hostOf(tenant)}/careers`;

/** The company's name from the careers page title ("Careers at NVIDIA Corporation"), or null. */
export const nameOf = (c: Careers) => clean(/^\s*Careers at\s+(.+)$/i.exec(c.title ?? "")?.[1]);

const WORKPLACE: Record<string, Workplace> = { remote: "remote", hybrid: "hybrid", onsite: "onsite", office: "onsite" };
const workplaceOf = (option: string | null | undefined) => WORKPLACE[clean(option)?.toLowerCase() ?? ""] ?? null;
const secondsIso = (s: number | null | undefined) => (s ? isoOf(s * 1000) : null);

/** The ISO-2 country PCSX ends a standardized place with ("Pune, MH, IN"), when the first place has one. */
function countryOf(places: string[] | null | undefined): string | null {
  return /,\s*([A-Z]{2})$/.exec(places?.[0] ?? "")?.[1] ?? null;
}

function jobUrl(tenant: string, domain: string, id: string): string {
  return `https://${hostOf(tenant)}/careers/job/${id}?domain=${encodeURIComponent(domain)}`;
}

export function pcsxJobOf(tenant: string, domain: string, p: PcsxPosition, description: string | null = null, applyUrl: string | null = null): Job {
  const locations = unique(p.locations ?? []);
  const workplace = workplaceOf(p.workLocationOption);
  return {
    id: p.id,
    title: p.name.trim(),
    url: jobUrl(tenant, domain, p.id),
    ...emptyJob(),
    applyUrl,
    location: locations[0] ?? null,
    locations,
    country: countryOf(p.standardizedLocations),
    remote: workplace === null ? null : workplace === "remote",
    workplaceType: workplace,
    department: clean(p.department),
    postedAt: secondsIso(p.postedTs),
    descriptionHtml: description,
    descriptionText: textOf(description),
    requisitionId: clean(p.atsJobId) ?? clean(p.displayJobId),
  };
}

export function v2JobOf(tenant: string, domain: string, p: V2Position, details = false): Job {
  const locations = unique([...(p.locations ?? []), p.location]);
  const workplace = workplaceOf(p.work_location_option);
  return {
    id: p.id,
    title: p.name.trim(),
    url: jobUrl(tenant, domain, p.id),
    ...emptyJob(),
    location: locations[0] ?? null,
    locations,
    remote: workplace === null ? null : workplace === "remote",
    workplaceType: workplace,
    department: clean(p.department),
    team: clean(p.business_unit),
    postedAt: secondsIso(p.t_create),
    updatedAt: secondsIso(p.t_update),
    descriptionHtml: details ? clean(p.job_description) : null,
    descriptionText: details ? textOf(p.job_description) : null,
    requisitionId: clean(p.ats_job_id) ?? clean(p.display_job_id),
  };
}

/** Both APIs answer 10 positions a page, whatever page size is asked for. */
export const PAGE_SIZE = 10;
/** The pause between two pages of one board: Eightfold answered 429 to about one call in ten at 1 s (2026-12-30). */
export const PAGE_PAUSE_MS = 2000;
/** The waits before trying a page again after the runtime's own retries of a 429 ran out. */
export const BACKOFF_MS = [30_000, 120_000];

/** The waits a board read makes (tests set them to 0). */
export const timing = { pauseMs: PAGE_PAUSE_MS, backoffMs: BACKOFF_MS };

/** `f`, tried again after each wait in timing.backoffMs when it ends in a 429 the runtime's own retries could not get past. */
export async function withBackoff<T>(f: () => Promise<T>, note: (line: string) => void): Promise<T> {
  for (let n = 0; ; n++) {
    try {
      return await f();
    } catch (e) {
      const refused = e instanceof Error && e.name === "Failure" && (e as { kind?: string }).kind === "network" && /HTTP 429/.test(e.message);
      if (!refused || n >= timing.backoffMs.length) throw e;
      note(`Eightfold asked us to slow down (429): waiting ${timing.backoffMs[n]! / 1000} s`);
      await Bun.sleep(timing.backoffMs[n]!);
    }
  }
}
