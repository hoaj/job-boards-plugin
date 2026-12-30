import { z } from "zod";
import { Failure } from "../runtime/envelope";
import { defineCommand, inputFailure } from "../runtime/command";
import getCareers from "../operations/getCareers";
import { boardOf, PAGE_CAP, slugOf } from "../lib/zoho";
import { boardOut, notFound } from "../lib/job";

/** A careers site that moved to the company's own domain redirects there; this CLI does not follow it. */
const notRedirected = <T>(p: Promise<T>, slug: string): Promise<T> =>
  p.catch((e) => {
    if (e instanceof Failure && e.kind === "drift" && /:http::30\d$/.test(e.fingerprint ?? "")) inputFailure(`Zoho Recruit redirects "${slug}" to another address, which this CLI does not follow.`);
    throw e;
  });

export default defineCommand({
  name: "job list",
  summary: "A company's open jobs on Zoho Recruit: title, place, country, remote, type, date; descriptions with --details (the careers page holds at most 750 jobs)",
  args: z.object({
    company: z.string().min(1).describe("the company's Zoho Recruit slug (agileengine) or its careers site link (https://agileengine.zohorecruit.com)"),
    details: z.boolean().default(false).describe("also print descriptions (the page holds them where the company shows them; without this flag they are left out)"),
  }),
  uses: [getCareers],
  output: boardOut,
  run: async ({ company, details }, { call, note }) => {
    const slug = slugOf(company);
    const none = `Zoho Recruit has no public careers site "${slug}".`;
    const p = await notRedirected(notFound(call(getCareers, { company: slug }), none), slug);
    if (p.jobs === null) inputFailure(none);
    if (p.jobs.length >= PAGE_CAP) note(`Zoho Recruit's careers page holds at most ${PAGE_CAP} jobs: "${slug}" may have more than are listed.`);
    return boardOf(slug, p.jobs, details);
  },
});
