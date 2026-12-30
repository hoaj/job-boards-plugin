import { z } from "zod";
import { Failure } from "../runtime/envelope";
import { defineCommand, inputFailure } from "../runtime/command";
import listPositions from "../operations/listPositions";
import { boardOf, slugOf } from "../lib/breezy";
import { boardOut, notFound } from "../lib/job";

/** A careers site that moved to the company's own domain redirects there; this CLI does not follow it. */
const notRedirected = <T>(p: Promise<T>, slug: string): Promise<T> =>
  p.catch((e) => {
    if (e instanceof Failure && e.kind === "drift" && /:http::30\d$/.test(e.fingerprint ?? "")) inputFailure(`Breezy HR redirects "${slug}" to another address, which this CLI does not follow.`);
    throw e;
  });

export default defineCommand({
  name: "job list",
  summary: "A company's open jobs on Breezy HR: title, locations, country, remote, department, type, salary text, date (no descriptions)",
  args: z.object({
    company: z.string().min(1).describe("the company's Breezy HR slug (handsome-brook-farms) or its careers site link (https://handsome-brook-farms.breezy.hr)"),
  }),
  uses: [listPositions],
  output: boardOut,
  run: async ({ company }, { call }) => {
    const slug = slugOf(company);
    const f = await notRedirected(notFound(call(listPositions, { company: slug }), `Breezy HR has no public careers site "${slug}".`), slug);
    return boardOf(slug, null, f);
  },
});
