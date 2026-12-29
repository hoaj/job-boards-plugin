// Greenhouse's job board API (boards-api.greenhouse.io/v1/boards/<token>/jobs): its answer, and its mapping into Job.
import { z } from "zod";
import { clean, decodeEntities, emptyJob, isoOf, periodOf, salaryOf, segmentAfter, textOf, unique, type Board, type Job } from "./job";

const text = z.string().nullish();

export const board = z.object({
  jobs: z.array(
    z.object({
      id: z.number(),
      title: z.string(),
      absolute_url: z.string().min(1),
      location: z.object({ name: text }).nullish(),
      first_published: text,
      updated_at: text,
      application_deadline: text,
      requisition_id: text,
      language: text,
      company_name: text,
      // pay_transparency=true: the ranges the company publishes
      pay_input_ranges: z.array(z.object({ min_cents: z.number().nullish(), max_cents: z.number().nullish(), currency_type: text, title: text })).nullish(),
      // content=true (--details): the description as escaped HTML, and the job's departments and offices
      content: text,
      departments: z.array(z.object({ name: text })).nullish(),
      offices: z.array(z.object({ name: text })).nullish(),
    }),
  ),
});
type Answer = z.infer<typeof board>;

/** A board token from a board link (job-boards.greenhouse.io/<t>, boards.greenhouse.io/<t>, the EU boards, the embed), or the token as given. */
export const slugOf = (company: string) =>
  segmentAfter(company, /^(?:https?:\/\/)?(?:job-boards|boards)(?:\.eu)?\.greenhouse\.io\/(?:embed\/job_board(?:\/js)?\?for=)?([A-Za-z0-9_-]+)/i);

export function jobOf(j: Answer["jobs"][number]): Job {
  const pay = j.pay_input_ranges?.[0];
  const html = j.content ? decodeEntities(j.content) : null;
  const location = clean(j.location?.name);
  return {
    id: String(j.id),
    title: j.title.trim(),
    url: j.absolute_url,
    ...emptyJob(),
    applyUrl: j.absolute_url,
    location,
    locations: unique([location, ...(j.offices ?? []).map((o) => o.name)]),
    department: clean(j.departments?.[0]?.name),
    salary: pay
      ? salaryOf({
          min: typeof pay.min_cents === "number" ? pay.min_cents / 100 : null,
          max: typeof pay.max_cents === "number" ? pay.max_cents / 100 : null,
          currency: pay.currency_type,
          period: periodOf(pay.title) ?? "year",
          text: pay.title,
        })
      : null,
    postedAt: isoOf(j.first_published),
    updatedAt: isoOf(j.updated_at),
    applicationDeadline: isoOf(j.application_deadline),
    descriptionHtml: html,
    descriptionText: textOf(html),
    language: clean(j.language),
    requisitionId: clean(j.requisition_id),
  };
}

export function boardOf(token: string, r: Answer): Board {
  const jobs = r.jobs.map(jobOf);
  return { company: { slug: token, name: clean(r.jobs[0]?.company_name), url: `https://job-boards.greenhouse.io/${token}` }, total: jobs.length, jobs };
}
