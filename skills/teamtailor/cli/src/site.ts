// The site this CLI skill wraps. Public, no sign-in: the RSS feed of open jobs that every company serves on its Teamtailor
// careers site, <company>.teamtailor.com/jobs.rss (an Operation's rest.host names it). Careers sites on a company's own
// domain are not reached.
import { defineSite, type Auth } from "./runtime/site";

const WRITES = "Applying for a job is the user's own, on the company's job page";

export default defineSite({
  plugin: "job-boards",
  skill: "teamtailor",
  repo: "hoaj/job-boards-plugin",
  version: "0.3.0",
  generatedWith: "0.39.0",
  origin: "https://teamtailor.com",
  graphqlPath: "/graphql",
  auth: "none" as Auth,
  needsChrome: false,
  // Whether the plugin repo's daily drift check (.github/workflows/drift-check.yml) runs this skill's read-only `check`. add-skill
  // asks; false keeps the skill out of it (a site that must not see traffic from CI, a short-lived sign-in).
  dailyCheck: true,
  // Public XML (operations/); no cookie or token needed. A careers site's robots.txt (2026-12-30) disallows /app/,
  // /messages/, /messenger/, /facebook/tab/ and /jobs/internal/ for all agents, not /jobs.rss.
  bootstrap: async () => ({ headers: {} }),
  headers: { accept: "application/rss+xml,application/xml,text/xml", "user-agent": "job-boards-plugin (+https://github.com/hoaj/job-boards-plugin)" },
  // Non-GET requests the pages send that change no data (token refresh, post-login), so
  // check --writes lets them through; every other non-GET is aborted while a trigger runs.
  readOnlyRequests: [],
  // Requests this CLI never sends, whatever a command or --confirm says: what the maintainer decided
  // it must never do (place an order, pay, delete the account). { method?, path, why } or
  // { graphql, why }; see the generator's reference/contracts.md.
  never: [
    { method: "POST", path: "/*", why: WRITES },
    { method: "PUT", path: "/*", why: WRITES },
    { method: "PATCH", path: "/*", why: WRITES },
    { method: "DELETE", path: "/*", why: WRITES },
  ],
  accounts: async () => [],
});
