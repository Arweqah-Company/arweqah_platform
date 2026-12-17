## Overview

The «Project stages» card: five stages (Setup, Planning, Execution, Archiving, Closing), each with «N of M», the current one shaded. Under the bar a «Current stage» line and the «Move to “next”» button (role key `projects.overview.move_stage`): primary when the stage's list is finished, secondary with «N left (finish or skip them)» while an item remains. Moving is forward only, and a «Last stage» badge shows in the last one. The card needs the role key `projects.overview.view_stages`.

The overview has two inner tabs. Every card has its own role key; **a card whose key your role lacks is not shown at all**, and a card that reads another page (requests, payments, plan, costs, records, reports, files, contract, team, stakeholders) shows only what that page lets you see.

**«Summary» tab** (the cards in this order):

| Card | What it shows | Role key |
|---|---|---|
| Project stages | The five stages with «N of M», a «Current stage» line and the «Move to “next”» button | `projects.overview.view_stages` (button: `move_stage`) |
| Currently late | Everything past its day, the most overdue first: requests, payments, deliverables, plan activities, costs not spent, open decisions past their «Reply by» day; a filter by kind, five at first and «Show all (N)»; a click opens the page of that item | `projects.overview.view_late` (each kind also needs its page's key) |
| Waiting for you | What is left of the current stage's list (to do or locked), the first five with the total as a badge; «The current stage's list is complete.» when nothing is left; a click goes to where the item links to | `projects.overview.view_stages` |
| Next 30 days | Every date in the next 30 days: payments to collect, deliverables ending, requests due, decisions to answer | `projects.overview.view_next` |
| Latest status report | «Report N», its declared status and period, and «All reports» | `projects.overview.view_last_report` |
| Main documents | Contract and scope (1.1), charter (0.1), project management plan (0.2), baseline schedule (2.1), approved budget (3.1), each with «N files» or «Missing», and «All files» | `projects.overview.view_documents` |
| Targets | Each target with its indicator and progress | `projects.targets.view` |

**«About the project and its details» tab** (shown with `projects.overview.view_details`): «Project identity» (name, code, client, portfolio, manager, dates and duration in months, progress against plan, stage and health); «About the project» (the free text «Summary and goals», up to 4000 characters, edited from the pen icon with `projects.overview.edit_summary`); «Value and money» (the «Contract <number>» or «No contract yet» badge, four tiles: contract value before VAT, approved changes, current value, budget / spent, and a line with the contracting party, our role, signing date, VAT and the number of payments; amounts show only with the amounts key, with `projects.overview.view_finance`); «Targets» (achieved, required and a progress bar); «Main deliverables» (the plan's first-level rows with progress, start and end, and the «Plan» button); «Our team» (members and roles, «Settings» button); «Owner party stakeholders» (names and e-mails, «All of them» button). A decision's «Reply by» day (an optional field of the decision form) is what puts it in «Currently late» and «Next 30 days».

Two more keys of this tab: `view_health` shows the calculated health (on track / at risk / off track) and its reason; `preview_client` opens the preview of what the owner party sees.
