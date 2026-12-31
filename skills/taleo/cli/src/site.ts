// The site this CLI skill wraps. Public, no sign-in: the pages and the job search of Oracle Taleo career sections, on each
// company's own <tenant>.taleo.net (an Operation's rest.host names it).
import { defineSite, type Auth } from "./runtime/site";

const WRITES = "Applying for a job is the user's own, on the company's job page";

export default defineSite({
  plugin: "job-boards",
  skill: "taleo",
  repo: "hoaj/job-boards-plugin",
  version: "0.4.0",
  generatedWith: "0.39.0",
  origin: "https://taleo.net",
  graphqlPath: "/graphql",
  auth: "none" as Auth,
  needsChrome: false,
  // Whether the plugin repo's daily drift check (.github/workflows/drift-check.yml) runs this skill's read-only `check`. add-skill
  // asks; false keeps the skill out of it (a site that must not see traffic from CI, a short-lived sign-in).
  dailyCheck: true,
  // Public pages and JSON (operations/); no cookie or token needed. A tenant has no robots.txt (404, 2026-12-31).
  // Oracle's terms forbid automated access; the maintainer chose to include Taleo (2026-12-31).
  bootstrap: async () => ({ headers: {} }),
  // The user-agent says what this is rather than claiming a Chrome it is not. tz and tzname are what the search page's
  // own script sends: the search answers an error without them. All of them go to every <tenant>.taleo.net too.
  headers: { accept: "application/json, text/html", tz: "GMT+00:00", tzname: "UTC", "user-agent": "job-boards-plugin (+https://github.com/hoaj/job-boards-plugin)" },
  // Non-GET requests the pages send that change no data (token refresh, post-login), so
  // check --writes lets them through; every other non-GET is aborted while a trigger runs.
  readOnlyRequests: [],
  // Requests this CLI never sends, whatever a command or --confirm says: what the maintainer decided
  // it must never do (place an order, pay, delete the account). { method?, path, why } or
  // { graphql, why }; see the generator's reference/contracts.md.
  // Unlike the other boards POST is not forbidden outright: the job search is a POST. An application goes through the
  // career section's pages (.ftl, .jsf).
  never: [
    { method: "POST", path: "/*.ftl", why: WRITES },
    { method: "POST", path: "/*.jsf", why: WRITES },
    { method: "POST", path: "/*apply*", why: WRITES },
    { method: "PUT", path: "/*", why: WRITES },
    { method: "PATCH", path: "/*", why: WRITES },
    { method: "DELETE", path: "/*", why: WRITES },
  ],
  accounts: async () => [],
});
