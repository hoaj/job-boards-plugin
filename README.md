# job-boards

Read public company job boards on Greenhouse, Lever, Ashby, Workable, Personio, Recruitee, JazzHR, Pinpoint, Eightfold, Rippling, JOIN, Paylocity, Teamtailor, Breezy HR, Zoho Recruit, d.vinci, BambooHR and Taleo: open jobs with locations, pay and descriptions.

A plugin for coding agents (Claude Code, Cursor, Codex, GitHub Copilot CLI). Each CLI skill in `skills/` wraps one site with a small compiled CLI that your agent runs for you. It notices when the site changes (Drift) and, once you agree, reports it here so it gets fixed.

**Maintainer:** [@hoaj](https://github.com/hoaj). Generated with [site-cli-creator](https://github.com/hoaj/site-cli-creator).

## Tasks

Every CLI skill has the Task `job list`: a company's open jobs, every one in the same shape across the eighteen job boards.
Where a board's list lacks descriptions (Eightfold, Rippling, JOIN, Paylocity, BambooHR, Taleo), the skill also has
`job show`: one job with its description, in the same shape. Breezy HR's list has none.

```
Task: "a company's open jobs on <greenhouse|lever|ashby|workable|personio|recruitee|jazzhr|pinpoint|eightfold|rippling|join|paylocity|teamtailor|breezy|zoho|dvinci|bamboohr|taleo>"
  command: job list --company <slug or board link> [--details, not on eightfold|rippling|join|paylocity|breezy|bamboohr|taleo] [--region us|eu, Lever only] [--start <n>] [--max <n>, both Eightfold and Taleo only]
  output:  company: {slug: string, name: string|null, url: string}
           total: number
           jobs: [{id: string, title: string, url: string, applyUrl, location, locations: [string], country,
                   remote: boolean|null, workplaceType: remote|hybrid|onsite|null, department, team,
                   employmentType: full-time|part-time|contract|temporary|internship|null, employmentTypeText,
                   salary: {min, max, currency, period: year|month|week|day|hour|null, text}|null,
                   postedAt, updatedAt, applicationDeadline, descriptionHtml, descriptionText, language, requisitionId}]
           next: number|null, Eightfold and Taleo only (the --start to go on from when --max stopped the read)
  uses:    one public feed per board (no sign-in); Personio --details may read the English feed too; Eightfold reads
           the careers page first, then pages of 10 jobs 2 s apart; JOIN pages of 5 jobs 1 s apart;
           Teamtailor pages of 500 jobs 1 s apart; Taleo reads a career section's search page, then pages of 25 jobs 1 s apart
  effect:  read

Task: "one job's description on <eightfold|rippling|join|paylocity|bamboohr|taleo>"
  command: job show --company <slug or board link> --id <id from job list>
  output:  company: {slug, name, url}, job: {the same fields as above}
  effect:  read
```

The feeds: Greenhouse `boards-api.greenhouse.io/v1/boards/<token>/jobs`, Lever `api.lever.co/v0/postings/<slug>` (and
`api.eu.lever.co`), Ashby `api.ashbyhq.com/posting-api/job-board/<name>`, Workable `apply.workable.com/api/v1/widget/accounts/<slug>`,
Personio `<slug>.jobs.personio.de/xml`, Recruitee `<slug>.recruitee.com/api/offers/`, JazzHR
`app.jazz.co/feeds/export/jobs/<slug>`, Pinpoint `<slug>.pinpointhq.com/postings.json`, Eightfold
`<tenant>.eightfold.ai/api/pcsx/search` (older sites `/api/apply/v2/jobs`), Rippling
`api.rippling.com/platform/api/ats/v1/board/<slug>/jobs`, JOIN `join.com/companies/<slug>` (the page's inline JSON), Paylocity
`recruiting.paylocity.com/recruiting/jobs/All/<id>` (the page's inline JSON; the company is named by its GUID), Teamtailor
`<slug>.teamtailor.com/jobs.rss` (careers sites on a company's own domain are not reached), Breezy HR
`<slug>.breezy.hr/json`, Zoho Recruit `<slug>.zohorecruit.com/jobs/Careers` (the page's inline JSON), d.vinci
`<slug>.dvinci-hr.com/jobPublication/list.json`, BambooHR
`<slug>.bamboohr.com/careers/list` (a job's description at `/careers/<id>/detail`), Taleo `<tenant>.taleo.net/careersection/<section>/`
(the search page, then its `searchjobs` POST; the company is a tenant, `tenant:section` or a careers link). Where a board is on a
host of its own (Personio, Recruitee, Pinpoint, Eightfold, Teamtailor, Breezy HR, Zoho Recruit, d.vinci, BambooHR, Taleo), the CLI reads
that host's robots.txt first and does not request a path it disallows (exit 2, input). A
company that has no board there exits 2 (input), not 3 (Drift). Fields an ATS does not publish are `null`: Greenhouse,
Personio, Pinpoint and Rippling give no country, JazzHR, Pinpoint and the Eightfold list give no posting date, and only
Lever, Ashby, Greenhouse, Recruitee, Pinpoint, Rippling (job show), JOIN (job show), BambooHR (job show, as text) and Breezy HR (as text) publish pay.

BambooHR's and Oracle's terms forbid automated access; the maintainer chose to include them.

## Requirements

- `curl`, which macOS, Linux and Git Bash on Windows already have. The CLI binaries download over HTTPS from this repo's public releases, with no GitHub account.
- [GitHub CLI](https://cli.github.com), logged in (`gh auth login`), only to report a problem with the Feedback skill, or to install from [`hoaj/job-boards-plugin`](https://github.com/hoaj/job-boards-plugin) if it is private (then you also need read access).
- [Google Chrome](https://www.google.com/chrome/), for CLI skills that sign in to a site, have write commands, or send requests from or read the site's pages in Chrome. The skill tells you when it needs it.
- macOS (Apple silicon or Intel), Linux (x64 or arm64) or Windows x64. On Windows the install step runs in Git Bash.

## Install

This repo is its own plugin marketplace, named `job-boards`: add the marketplace, then install the plugin from it.

### Claude Code

```
/plugin marketplace add hoaj/job-boards-plugin
/plugin install job-boards@job-boards
```

### Cursor

Settings → Plugins → Add marketplace → `hoaj/job-boards-plugin`, then install **job-boards**.

### Codex

```
codex plugin marketplace add hoaj/job-boards-plugin
codex plugin install job-boards
```

### GitHub Copilot CLI

```
copilot plugin marketplace add hoaj/job-boards-plugin
copilot plugin install job-boards@job-boards
```

There is no setup step. The first time your agent uses a CLI skill, it runs that skill's `install.sh`, which downloads the binary matching the skill's version into the skill's `bin/` folder. Skills that need a login open Chrome once for you to sign in.

### Any MCP client (Claude Desktop, Cursor, …)

Every CLI skill's binary is also an MCP server: `skills/<skill>/bin/<skill> mcp` serves the same Tasks as tools over stdio, with the same login, Drift checks and dry runs for writes. Clone this repo, get the binary once with `bash skills/<skill>/install.sh`, then add it to your client:

```json
{ "mcpServers": { "<skill>": { "command": "/path/to/job-boards/skills/<skill>/bin/<skill>", "args": ["mcp"] } } }
```

Claude Code: `claude mcp add <skill> -- /path/to/job-boards/skills/<skill>/bin/<skill> mcp` (the plugin above is the better fit there: it also brings the skills' guidance). Your session stays on your machine, in the same state dir the CLI uses.

### Remote mode (claude.ai and the phone)

To use a CLI skill from claude.ai or your phone, it has to run on a server you control. Ask your agent to deploy it: the `job-boards-deploy` skill walks through Railway, one server per CLI skill. You choose an Owner password that signs your clients in (the skill can generate one), give the server your Session on its Setup page (`/setup`), and add the server's `/mcp` address as a custom connector. It is for your own account only. A connector added in claude.ai also shows up in Claude Code; if you run the CLI skill's local `mcp` there too, turn the claude.ai one off with `/mcp`, or all claude.ai connectors with `"disableClaudeAiConnectors": true` in `~/.claude/settings.json`.

## Update

Update the plugin in your agent's plugin manager (Claude Code: `/plugin update job-boards`). A new version lands in a new folder, so the agent downloads the matching binary on first use. Right after a release, the binary can take a few minutes to build; `install.sh` says so when it is not there yet.

## Report a problem

Ask your agent to "report this". The `job-boards-feedback` skill drafts a GitHub issue on `hoaj/job-boards-plugin` from the CLI's error output (shapes and type names, never your data), shows it to you, and files it only when you say yes. It also files requests for things the plugin cannot do yet.

To check whether the site changed or the problem is on your side, ask your agent to run the skill's `check` command.

## Maintaining

Changes are made with the site-cli-creator generator (`add-skill`, `add-task`, `fix`). Every change to what is released bumps the version (`bun run bump <patch|minor|major>`); merging it to `main` builds and publishes the release.

### Daily drift check

`.github/workflows/drift-check.yml` runs every CLI skill's read-only `check` against its site each morning (and on demand: `gh workflow run drift-check.yml`), with the released binary. Drift opens an issue titled with its Fingerprint and labelled `drift`, the same issue a user's report would file, for `fix`; a failing check opens a `bug`, and an expired CI session a `ci-session` issue.

Every CLI skill is in it unless its `site.ts` says `dailyCheck: false` (the answer you gave when it was added; change it there and bump to change it). A skill with a login is checked only with a CI session stored as the secret `SESSION_<PLUGIN>_<SKILL>` (upper case, `-` as `_`), which `drift-check.yml` passes to the check by name (`add-skill` writes the line; a login skill without one turns the run red); until then it is skipped with a notice. Make it with a sign-in of its own, never a copy of your own `session.json` (the two would share a refresh token, and whichever renews first spends the other's):

```sh
(cd skills/<skill> && export SITE_CLI_HOME="$(mktemp -d)" && bin/<skill> login && gh secret set SESSION_<PLUGIN>_<SKILL> --repo hoaj/job-boards-plugin < "$SITE_CLI_HOME/session.json"; rm -rf "$SITE_CLI_HOME")
```

A site whose sign-in lasts only hours, or that rotates its refresh token on every renewal, needs this again when the check opens a `ci-session` issue.

A CI login with several accounts is checked for the one in the secret `ACCOUNT_<PLUGIN>_<SKILL>` (an id as `--account` takes it); without it, `check` stops at the account choice and the run opens a `check: … (input)` issue.

A site that shows signed-out visitors its sign-in page now and then (`signInWall` in `site.ts`) is only in the run's summary on such a day; when the check has seen that page on every run for a day, it opens a `check: … (sign-in-wall)` issue: the site may now want a sign-in for that content. A site whose Imunify360 refuses the runner's address is handled the same way, but opens its `check: … (blocked)` issue only after three days.

A run that could not check a skill at all (no released binary to install, a crash) is red, so GitHub tells you. GitHub turns a scheduled workflow off after 60 days with no activity in the repo; turn it back on with `gh workflow enable drift-check.yml --repo hoaj/job-boards-plugin`.
