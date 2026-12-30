// Pinpoint's public JSON job feed (<company>.pinpointhq.com/postings.json): its answer, and its mapping into Job.
import { z } from "zod";
import { clean, emptyJob, employmentOf, isoOf, periodOf, salaryOf, textOf, unique, type Board, type Job, type Workplace } from "./job";

const text = z.string().nullish();
const named = z.object({ name: text }).nullish();

const posting = z.object({
  id: z.string().min(1),
  title: z.string(),
  url: z.string().min(1),
  description: text,
  key_responsibilities: text,
  key_responsibilities_header: text,
  skills_knowledge_expertise: text,
  skills_knowledge_expertise_header: text,
  benefits: text,
  benefits_header: text,
  compensation: text,
  compensation_minimum: z.number().nullish(),
  compensation_maximum: z.number().nullish(),
  compensation_currency: text,
  compensation_frequency: text,
  compensation_visible: z.boolean().nullish(),
  deadline_at: text,
  employment_type: text,
  employment_type_text: text,
  workplace_type: text,
  job: z.object({ requisition_id: text, department: named, division: named }).nullish(),
  location: z.object({ name: text, city: text, province: text }).nullish(),
});
type Posting = z.infer<typeof posting>;

export const feed = z.object({ data: z.array(posting) });
export type Feed = z.infer<typeof feed>;

/** A company slug from a careers site link (<slug>.pinpointhq.com), lowercased, or the slug as given. */
export function slugOf(company: string): string {
  const m = /^(?:https?:\/\/)?([a-z0-9-]+)\.pinpointhq\.com(?:[/?#]|$)/i.exec(company.trim());
  return (m ? m[1]! : company.trim()).toLowerCase();
}

export const hostOf = (company: string) => `${company}.pinpointhq.com`;

const WORKPLACE: Record<string, Workplace> = { remote: "remote", hybrid: "hybrid", onsite: "onsite" };

/** The posting's sections as HTML: the description, then each section with its header. */
export function descriptionOf(p: Posting): string | null {
  const section = (header: string | null | undefined, body: string | null | undefined) => (clean(body) ? `${clean(header) ? `<h3>${clean(header)}</h3>` : ""}${body}` : "");
  return clean(
    [
      clean(p.description) ?? "",
      section(p.key_responsibilities_header, p.key_responsibilities),
      section(p.skills_knowledge_expertise_header, p.skills_knowledge_expertise),
      section(p.benefits_header, p.benefits),
    ].join(""),
  );
}

export function jobOf(p: Posting, details: boolean): Job {
  const place = unique([p.location?.city, p.location?.province]).join(", ");
  const workplace = WORKPLACE[clean(p.workplace_type)?.toLowerCase() ?? ""] ?? null;
  const pay = p.compensation_visible === false ? null : salaryOf({ min: p.compensation_minimum, max: p.compensation_maximum, currency: p.compensation_currency, period: periodOf(p.compensation_frequency), text: p.compensation });
  const html = details ? descriptionOf(p) : null;
  return {
    id: p.id,
    title: p.title.trim(),
    url: p.url,
    ...emptyJob(),
    applyUrl: p.url,
    location: clean(p.location?.name) ?? (clean(place) || null),
    locations: unique([p.location?.name, place]),
    remote: workplace === null ? null : workplace === "remote",
    workplaceType: workplace,
    department: clean(p.job?.department?.name),
    team: clean(p.job?.division?.name),
    ...employmentOf(p.employment_type_text ?? p.employment_type),
    salary: pay,
    applicationDeadline: isoOf(p.deadline_at),
    descriptionHtml: html,
    descriptionText: textOf(html),
    requisitionId: clean(p.job?.requisition_id),
  };
}

export function boardOf(slug: string, f: Feed, details: boolean): Board {
  const jobs = f.data.map((p) => jobOf(p, details));
  return { company: { slug, name: null, url: `https://${hostOf(slug)}` }, total: jobs.length, jobs };
}
