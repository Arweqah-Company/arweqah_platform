# Problem fixes («Solve with Claude»)

Everything the automatic fix of problem reports does is recorded here, one file per run, so that when something goes wrong later you can find what was changed, why, and how to undo it.

- **The log:** [`../problem-fixes-log.md`](../problem-fixes-log.md), newest first, one table row and a short summary per run. It is **generated** (`npm run docs:fixes`) from the entries and checked in CI; never edit it by hand.
- **The entries:** [`entries/`](entries/), one file per run, named `<date>-t<ticket number>-<first eight letters of the run>.md` (format: [`TEMPLATE.md`](TEMPLATE.md)). The workflow writes them from what Claude reported; they are never edited after the merge (a correction is a later entry that points to it).
- **The plan:** [`../plans/phase-10-problem-fix.md`](../plans/phase-10-problem-fix.md).

## What a run does

1. The owner presses «Solve with Claude» on a problem report ticket; the platform starts `.github/workflows/problem-fix.yml` (from `main`) with the run's number.
2. The workflow reads the problem from the platform and lets Claude look for the cause, write a test that fails, and fix it (Claude only edits files).
3. Guards check the change (see below). If it passes, the workflow opens a pull request into `dev`, waits for CI and CodeRabbit (two rounds of fixes at most), and merges it (`dev_only` and `dev_and_live` modes; `dry_run` stops after opening it).
4. In `dev_and_live` mode the same fix is copied onto a branch from `main`, goes through the same checks, and is merged (production deploys by itself); nothing else of `dev` goes to production.
5. The platform receives the result: an explanation for the employee and a request to close the ticket, or the reason it stopped.
6. A run that merged no fix (an explanation, a stop, a failure) still gets its entry, in a documents-only pull request into `dev`.

## The guards (`scripts/problem-fix/guard.mjs`)

The change is **not** merged on its own if it touches `.github/`, `scripts/`, `CLAUDE.md`, package or lock files, Docker files, env files, tsconfig, or the database migrations; if it is larger than the limits in the platform's settings (files and lines); if a code fix adds no test; if a line it adds to a plan, a decision or the README lacks the mark `🤖 عبر workflow «حلّ بـ Claude» — تذكرة #<n> · تشغيل <run> · PR #<x>`; or if text the employee wrote, a token, a key or an e-mail address appears in anything it adds (the repository is public). Then the run ends as «needs a person» and its entry says why.

## Find a run

- By ticket: the platform's ticket page shows the card of the runs, with the pull requests and the entry.
- By number: `ls docs/problem-fixes/entries | grep t123-` (ticket 123), or search the log for the run's first eight letters.
- By commit: every commit the workflow made carries the trailer `Problem-Fix-Run: <run id>`:
  `git log --all --grep "Problem-Fix-Run: <run id>"`

## Revert a fix

Each environment has its own commit (the squash merge into `dev`, and the one into `main` in the live mode). On a branch from that environment:

```
git fetch origin dev && git log origin/dev --grep "Problem-Fix-Run: <run id>" --format=%H     # staging
git fetch origin main && git log origin/main --grep "Problem-Fix-Run: <run id>" --format=%H    # production
git revert <sha>
```

Open a pull request with the revert (into `main` for production, by the usual release rules). The fix changed no data (migrations are never part of an automatic fix), so there is nothing else to undo. If the entry says documents were changed, the revert brings them back too.

## Secrets and settings

Repository secrets: `ANTHROPIC_API_KEY`, `FIX_BOT_TOKEN` (Contents and Pull requests read/write on this repository), `PROBLEM_FIX_CALLBACK_SECRET` (the same text as the platform's GitHub connection). In the platform: Settings → Problem reports (the mode and limits) and Settings → GitHub (the repository, the workflow file, the token that may start workflows, the shared secret). The guide in those screens has the steps.
