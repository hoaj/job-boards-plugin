// The robots.txt of a company's own host (the same file in every CLI skill that reads one): read once per host per
// process, before the first request there. A path it disallows is the user's input (exit 2).
import { Failure } from "../runtime/envelope";
import type { Fetch } from "../runtime/site";

/** The product token of the plugin's user-agent: a robots.txt group naming it wins over `*`. */
export const AGENT = "job-boards-plugin";
// Sent with the request itself, so a redirect to a host off the site's domain keeps it instead of getting the runtime's
// browser one.
const USER_AGENT = `${AGENT} (+https://github.com/hoaj/job-boards-plugin)`;

type Rule = { allow: boolean; pattern: string };

/** The rules of the group for AGENT, or else for `*`; groups naming the same agent count as one (RFC 9309). */
export function parseRobots(text: string): Rule[] {
  const groups = new Map<string, Rule[]>();
  let agents: string[] = [];
  let open = false; // still reading a group's user-agent lines
  for (const line of text.replace(/^\uFEFF/, "").split(/\r\n|\r|\n/)) {
    const m = /^\s*([A-Za-z-]+)\s*:\s*(.*?)\s*$/.exec(line.replace(/#.*/, ""));
    if (!m) continue;
    const key = m[1]!.toLowerCase();
    const value = m[2]!;
    if (key === "user-agent") {
      if (!open) agents = [];
      open = true;
      const agent = value.toLowerCase();
      agents.push(agent);
      if (!groups.has(agent)) groups.set(agent, []);
    } else if (key === "allow" || key === "disallow") {
      open = false;
      if (value) for (const agent of agents) groups.get(agent)!.push({ allow: key === "allow", pattern: value });
    }
  }
  return groups.get(AGENT) ?? groups.get("*") ?? [];
}

/** Whether a rule's pattern matches the path from its start: `*` is any run of characters, a final `$` the path's end. */
function matches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith("$");
  const parts = (anchored ? pattern.slice(0, -1) : pattern).split("*");
  const first = parts.shift()!;
  if (!path.startsWith(first)) return false;
  const last = anchored ? parts.pop() : undefined;
  let at = first.length;
  for (const part of parts) {
    const found = path.indexOf(part, at);
    if (found < 0) return false;
    at = found + part.length;
  }
  if (!anchored) return true;
  if (last === undefined) return at === path.length; // no `*` before the `$`
  return path.endsWith(last) && path.length - last.length >= at;
}

/** Whether the rules allow the path (with its query): the longest matching pattern decides, Allow on a tie. */
export function allowed(rules: Rule[], path: string): boolean {
  let best: Rule | undefined;
  for (const r of rules) {
    if (!matches(r.pattern, path)) continue;
    if (!best || r.pattern.length > best.pattern.length || (r.pattern.length === best.pattern.length && r.allow)) best = r;
  }
  return best?.allow ?? true;
}

const cache = new Map<string, Promise<Rule[]>>();

/** Forgets every robots.txt read (tests). */
export const clearRobots = () => cache.clear();

/**
 * An answer other than 200, or none, holds no rules. RFC 9309 would have a 5xx or no answer disallow everything; this
 * plugin allows them instead, and says so.
 */
async function read(fetch: Fetch, host: string, url: string, note: (message: string) => void): Promise<Rule[]> {
  let failed: string;
  try {
    const r = await fetch(url, { headers: { "user-agent": USER_AGENT } });
    if (r.status === 200) return parseRobots(await r.text());
    await r.body?.cancel();
    if (r.status < 500) return [];
    failed = `HTTP ${r.status}`;
  } catch {
    failed = "no answer";
  }
  note(`robots.txt of ${host} could not be read (${failed}); going on as if it allows`);
  return [];
}

/** Ends as input when the host's robots.txt disallows the url. */
export async function assertRobots(fetch: Fetch, url: string, note: (message: string) => void): Promise<void> {
  const { protocol, host, pathname, search } = new URL(url);
  let rules = cache.get(host);
  if (!rules) cache.set(host, (rules = read(fetch, host, `${protocol}//${host}/robots.txt`, note)));
  if (!allowed(await rules, pathname + search)) throw new Failure("input", `robots.txt of ${host} disallows ${pathname + search}`);
}
