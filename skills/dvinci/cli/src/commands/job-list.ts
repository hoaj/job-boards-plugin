import { z } from "zod";
import { defineCommand, inputFailure } from "../runtime/command";
import { Failure } from "../runtime/envelope";
import listPublications from "../operations/listPublications";
import { boardOf, slugOf } from "../lib/dvinci";
import { boardOut, notFound } from "../lib/job";

/** A careers site that moved to the company's own domain redirects there; this CLI does not follow it. */
const notRedirected = <T>(p: Promise<T>, slug: string): Promise<T> =>
  p.catch((e) => {
    if (e instanceof Failure && e.kind === "drift" && /:http::30\d$/.test(e.fingerprint ?? "")) inputFailure(`d.vinci redirects "${slug}" to another address, which this CLI does not follow.`);
    throw e;
  });

export default defineCommand({
  name: "job list",
  summary: "A company's open jobs on d.vinci: title, locations, country, department, working time, dates; descriptions with --details",
  args: z.object({
    company: z.string().min(1).describe("the company's d.vinci slug (budenheim) or its careers site link (https://budenheim.dvinci-hr.com)"),
    details: z.boolean().default(false).describe("also print descriptions (the list always holds them; without this flag they are left out)"),
  }),
  uses: [listPublications],
  output: boardOut,
  run: async ({ company, details }, { call }) => {
    const slug = slugOf(company);
    const none = `d.vinci has no public careers site "${slug}".`;
    // A company with no careers site has no host at all: the name does not resolve.
    const f = await notRedirected(notFound(call(listPublications, { company: slug }), none), slug).catch((e) => {
      if (e instanceof Failure && e.kind === "network" && e.message.includes("ENOTFOUND")) inputFailure(none);
      throw e;
    });
    return boardOf(slug, f, details);
  },
});
