# TKT-000123 — Short technical title

- Run: 00000000-0000-0000-0000-000000000000
- Ticket: TKT-000123
- Mode: dev_only
- Date: 2026-12-01 14:30
- Outcome: code_fix
- Dev PR: #12
- Live PR: -

## Problem
What happens, technically: page, route, status, error class. Never the employee's words (the repository is public).

## Root cause
Why it happens, with file and function names.

## Fix
What changed and what was deliberately left alone.

## Verification
- Test that failed first: `file › name`
- Before the fix: what the test showed
- After the fix: what it shows now
- Other checks: what else passed

## How to revert
Each environment has its own commit, found by the trailer the workflow wrote. On a branch from that environment:

```
git fetch origin dev && git log origin/dev --grep "Problem-Fix-Run: <run id>" --format=%H   # staging
git fetch origin main && git log origin/main --grep "Problem-Fix-Run: <run id>" --format=%H   # production
git revert <sha>
```

Then open a pull request with the revert (the log entry of this run stays as the record).

## Documents changed
- `docs/plans/phase-2-tickets.md`: what the line said -> what it says now

## Why it stopped
Only when the run did not finish a fix (needs a person, failed, trial): the reason, technically.
