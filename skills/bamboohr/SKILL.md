---
name: bamboohr
description: "Use when the user asks for a company's open jobs on BambooHR (<company>.bamboohr.com/careers): titles, places, workplace, department and type, and one job's description, date and pay. Read only."
---
<!-- version: 0.4.0 -->

# bamboohr

- `bin/bamboohr` (`bin/bamboohr.exe` on Windows) in this skill's folder is a CLI for https://bamboohr.com; below, `bamboohr` means that path. Every command prints exactly one JSON document on stdout; progress goes to stderr.
- Write commands (marked in the table) print a dry run without `--confirm`. Show the user the dry run and get an explicit yes before rerunning with `--confirm`.
- A Task that spans several logins or sites is never one command: chain commands from each CLI skill.
- robots.txt: before the first request to a company's host the CLI reads that host's `/robots.txt`, once a run; a path it disallows is not requested and ends as input (exit 2), `robots.txt of <host> disallows <path>`. Tell the user the company's site does not allow it; do not read it another way.
- BambooHR's and Oracle's terms forbid automated access; the maintainer chose to include them.
- The list has no description, date or pay, and usually no country: `job show` adds them for one job.
- Session, network and input failures are handled here. Only Drift, bugs (a bot block that keeps happening is one), and missing Tasks go to the `job-boards-feedback` skill.

## Commands

<!-- commands:start -->
| Command | Flags | Does |
|---|---|---|
| `bamboohr job list` | `--company <company>` the company's BambooHR slug (eco) or its careers site link (https://eco.bamboohr.com/careers) | A company's open jobs on BambooHR: title, place, workplace, department, type; a job's description, date and pay with job show |
| `bamboohr job show` | `--company <company>` the company's BambooHR slug (eco) or its careers site link (https://eco.bamboohr.com/careers)<br>`--id <id>` the job's id (a number), as job list prints it | One job on a BambooHR careers site, with its description, date and published pay (the job list lacks them) |
<!-- commands:end -->

Built-ins: `help` (commands, flags, exit codes as JSON; `<command> --help` prints one command's flags), `check [--op <name>] [--writes]`, `doctor` and `version`. Global flags: `--account <id>`, `--confirm`.

Run the command the user's question needs. There is no setup step; recover only on failure.

## When it fails

A failure is `{"error": {"kind", "message", "next", ...}}` with a fixed exit code. Do what `next` says:

| Exit / case | kind | Do |
|---|---|---|
| `bin/bamboohr` missing | | Run `bash <this skill's folder>/install.sh` once (Git Bash on Windows), then retry |
| 1 | bug | Tell the user and offer to file it with `job-boards-feedback`, passing the envelope. File only on a yes |
| 2 | input | Fix the flags (see `bamboohr help`) |
| 2, error lists accounts | input | Ask the user which account, then pass `--account <id>` on this and later calls |
| 3 | drift | Stop. Offer to file it with `job-boards-feedback`, passing the envelope. File only on a yes |
| 5 | network | Tell the user the site isn't responding, and stop |
| 5, error has `blocked` | network | Tell the user the site refused the request as automated traffic, and stop; do not retry to find out. Ask the user whether it happens every time; if so, offer a bug report with `job-boards-feedback` (the site blocks the CLI). File only on a yes |
| 5, `blocked` is `sign-in-wall` | network | Tell the user the site showed its sign-in page instead, as it does to busy signed-out visitors, and stop; do not retry now or work around it. Try again in a few hours; offer a bug report only if it still happens after a day |
| The CLI can't do what the user asked | | Offer a feature request with `job-boards-feedback` |
| The user asks whether it works, or a failure looks odd | | Run `bamboohr check` and report what it prints |

On Drift the site has changed away from what the CLI understands. Stop the task there. Answer only from what the CLI returns: never work around Drift with `curl`, raw API calls or the browser, because that answer would rest on a response nobody has checked.

## When NOT to use

- Anything the Commands table does not list: offer a feature request instead of improvising, except what the lines at the end of this list name, which the user always does on the site.
- Bulk scraping or automated polling of the site.
<!-- never:start -->
- Applying for a job is the user's own, on the company's job page. The CLI never sends `POST /*`; the user does it on the site.
- Applying for a job is the user's own, on the company's job page. The CLI never sends `PUT /*`; the user does it on the site.
- Applying for a job is the user's own, on the company's job page. The CLI never sends `PATCH /*`; the user does it on the site.
- Applying for a job is the user's own, on the company's job page. The CLI never sends `DELETE /*`; the user does it on the site.
<!-- never:end -->
