// The site this CLI skill wraps. Public, no sign-in: Pinpoint's JSON job feed, which every company serves on its own
// <company>.pinpointhq.com (an Operation's rest.host names it).
import { defineSite, type Auth } from "./runtime/site";

const WRITES = "Applying for a job is the user's own, on the company's job page";

export default defineSite({
  plugin: "job-boards",
  skill: "pinpoint",
  repo: "hoaj/job-boards-plugin",
  version: "0.3.0",
  generatedWith: "0.37.0",
  origin: "https://pinpointhq.com",
  graphqlPath: "/graphql",
  auth: "none" as Auth,
  needsChrome: false,
  // Whether the plugin repo's daily drift check (.github/workflows/drift-check.yml) runs this skill's read-only `check`. add-skill
  // asks; false keeps the skill out of it (a site that must not see traffic from CI, a short-lived sign-in).
  dailyCheck: true,
  // Public JSON (operations/); no cookie or token needed. A company's robots.txt (2026-12-30) disallows /mydata, /admin
  // and /companies, not /postings.json; a few companies disallow everything, and the actor's directory leaves those out.
  bootstrap: async () => ({ headers: {} }),
  // The user-agent says what this is rather than claiming a Chrome it is not. It goes to every <company>.pinpointhq.com
  // too (tenantDomain defaults to the origin's domain, pinpointhq.com).
  headers: { accept: "application/json", "user-agent": "job-boards-plugin (+https://github.com/hoaj/job-boards-plugin)" },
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
