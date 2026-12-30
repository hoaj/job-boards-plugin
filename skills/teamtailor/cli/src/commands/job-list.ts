import { z } from "zod";
import { Failure } from "../runtime/envelope";
import { defineCommand, inputFailure } from "../runtime/command";
import getFeed from "../operations/getFeed";
import { boardOf, PAGE, slugOf, timing } from "../lib/teamtailor";
import { boardOut, clean, notFound } from "../lib/job";

/** A careers site that moved to the company's own domain redirects there; this CLI does not follow it. */
const notRedirected = <T>(p: Promise<T>, slug: string): Promise<T> =>
  p.catch((e) => {
    if (e instanceof Failure && e.kind === "drift" && /:http::30\d$/.test(e.fingerprint ?? "")) inputFailure(`Teamtailor redirects "${slug}" to another address, which this CLI does not follow.`);
    throw e;
  });

export default defineCommand({
  name: "job list",
  summary: "A company's open jobs on Teamtailor: title, locations, country, workplace, department, date; descriptions with --details",
  args: z.object({
    company: z.string().min(1).describe("the company's Teamtailor slug (career) or its careers site link (https://career.teamtailor.com); careers sites on a company's own domain are not reached"),
    details: z.boolean().default(false).describe("also print descriptions (the feed always holds them; without this flag they are left out)"),
  }),
  uses: [getFeed],
  output: boardOut,
  run: async ({ company, details }, { call }) => {
    const slug = slugOf(company);
    const read = (offset: number) => call(getFeed, { company: slug, perPage: String(PAGE), offset: offset ? String(offset) : undefined });
    const first = await notRedirected(notFound(read(0), `Teamtailor has no public careers site "${slug}".`), slug);
    const items = [...(first.rss.channel.item ?? [])];
    // A full page means there may be more; a feed that repeats itself ends the loop.
    for (let got = items.length; got === PAGE; ) {
      await Bun.sleep(timing.pauseMs);
      const page = (await read(items.length)).rss.channel.item ?? [];
      got = page.length;
      if (page[0] && items.some((i) => i.guid === page[0]!.guid)) break;
      items.push(...page);
    }
    return boardOf(slug, clean(first.rss.channel.title), items, details);
  },
});
