## The project page

A project opens from the «View» icon or by clicking its row in the projects list. A dark header shows its name, owner, code, start and end dates, current stage, health (on track / at risk / off track) and progress against plan, and under it the tab bar. The «Create the owner link» button (shown to those who hold `tab_client`) opens the owner party tab of the settings; it reads «Owner link» once the link exists. Beside it, «What the owner party sees» (`client_preview`) opens the preview of the owner party's portal.

### Who sees it

- **The platform key of each section (read only):** «Overview» `projects.overview.view`, «Requests» `projects.requests.view`, «Files» `projects.files.view`, «Targets» `projects.targets.view`, «Stakeholders» `projects.stakeholders.view`. A person given a section's key sees it and changes nothing in it. «Settings» has no view key in the permissions page.
- **What goes beyond reading is decided by your role in the project's own team** (the «Roles and permissions» page): someone who is not on the team sees the sections they may see and cannot add or edit. A project's manager is added to its team automatically with the first role.
- The bar lists only a section that is built, that you may see and that is not hidden for this project. The conversations come in a later release.

### Overview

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

### Files

Eleven foldable sections (the document types), each with its documents, a «N files» count and an «Add a file or a link» icon. A «N required missing» badge sits at the top. Search by document, its code, the file name or who uploaded it, and a «Filter» button with: main folder, document status, uploaded by, file type, uploaded from, uploaded to.

| Action | What happens | Role key |
|---|---|---|
| Add a file | A window with the drop box (up to the limit the administrator set; PDF, pictures, Word, Excel, PowerPoint, CSV) | `projects.files.upload` |
| Add a link | An «Or a link» field starting with `https://` (a file or a link is needed) | `projects.files.add_link` |
| View | A preview window inside the system | `projects.files.preview` |
| Download | Downloads the file | `projects.files.download` |
| Delete | Deletes the file or link after confirming; it can be restored from «Deleted items» | `projects.files.delete` |
| «Required» switch on a document's row | Makes it required for this project alone, or undoes it; the «required missing» count and the closing-folders condition follow it | `projects.files.required` |

A stage-list item linked to a document stays «locked» until a file or link exists under it, and deleting the last one puts it back to «waiting».

### Stakeholders

The owner party's people in this project: name, e-mail and phone. The e-mail is their sign-in to the owner link and cannot repeat in the project. Table or cards, search by name, e-mail or phone, a «Link access» filter (has access / no access / access withdrawn) and export.

| Action | What happens | Role key |
|---|---|---|
| Stakeholder | Adds a person | `projects.stake.create` |
| Edit | Changes their details | `projects.stake.edit` |
| Delete | Deletes them after confirming (can be restored) | `projects.stake.delete` |
| Grant access to the link | Makes a password **shown once**, kept only as a hash | `projects.stake.grant` |
| Regenerate the password | A new one; the old stops working | `projects.stake.regen` |
| Withdraw access | Withdraws this person's access only | `projects.stake.revoke` |
| Import | Fills the list from a file (name and e-mail required), row by row, refusing a repeated e-mail | `projects.stake.import` |
| Export | Exports the list | `projects.stake.export` |

«Send an invitation» (needs `projects.psettings.client_email`) opens the invitation window for that person: it gives them a new password at the moment of sending. After five wrong passwords on the owner link the person is locked for 15 minutes and the row shows «Locked for now»; a person with the grant key (`projects.stake.grant`) can open the lock earlier with the «Open the lock» icon. Granting a new password or withdrawing access signs the person out everywhere.

### Settings

Seven tabs, of which only the ones your role shows appear.

| Tab | What it holds | Role keys |
|---|---|---|
| Team and roles | An add row (employee, role, starts on, «Add member») and a table with change role and remove | `projects.psettings.team`, `team_add`, `team_edit`, `team_remove` |
| Stages and lists | A card per stage and its items: «Mark complete», «Skip» with an optional reason, an «Exceptional item» for this project alone | `tab_stages`, `tick_item`, `stage_skip`, `stage_extra` |
| Billing path | The five stages with their steps and roles, move a stage earlier or later, the effective date, the invoice issue days and the certificate alert | `invoice_path` |
| Owner party | Four cards. **Link:** status (not created, active, disabled, expired), the address with «Copy the link», the expiry day, how many stakeholders can enter, «Create the owner link» and «Disable the link for everyone». **Link behaviour** (once the link exists): let the owner party create requests, e-mail it on each update (the choice is stored; the update e-mail itself is not built yet), the expiry day, «Save». **What the owner party sees:** the ten sections, each closed by default; switch on plan, files, payments or costs and press «Save» (requests are shared one by one in the requests tab, the others say «Coming soon»; costs can be shared but the portal draws none yet). **Invitation e-mail** (while the link is active): the invitations sent so far (when, by whom, to whom, password together or apart, result) and «Send an invitation». | `tab_client` (see the tab and the address), `client_link` (create, disable, expiry day), `client_allow_requests`, `client_notify`, `client_share`, `client_email` (invitation), `client_preview` (preview) |
| Project log | By, event, when; search and export | `tab_log`, `log_export` |
| Deleted items | The item, section, who deleted it and when, and a «Restore» button | `tab_deleted`, `restore` |
| Project details | The form's data with «Edit», the «Last level of the plan» (detailed or general activity) and the «Visible sections of this project» (a switch per section, saved at once) | `tab_details`, `plan_last_level`, `sections` |


### The plan

The «Plan» tab is a tree of four levels (stage › deliverable › general activity › detailed activity; or three, by «Last level of the plan» in the project settings). Numbering is 1, 1.1, 1.1.1, and a parent's dates and progress are worked out from its children (progress weighted by days). Only an **item with nothing under it** takes dates, progress, a person in charge, a milestone mark and dependencies. `projects.plan.view` opens the tab; each button has its key in your role in the team.

| What | What you see | Key |
|---|---|---|
| Figures | Plan progress, activities (done / late), critical path, nearest milestone, plan end against the project end | `plan.view` |
| View | Table, table and Gantt, Gantt; the scale day / week / month / quarter; «Today»; expand / collapse all | `plan.view`, and `plan.view_gantt` for the Gantt |
| Analysis | Critical path (activities with no float), baseline (grey bars), colour by (status / person / stage), highlight, show until | `plan.view_gantt` |
| Plan columns | Choose the columns, including baseline deviation, actual dates, «Not earlier than» and «Binding date» | `plan.columns` |
| Update progress | The percentage box in the table is saved at once | `plan.edit_progress` |
| Edit the plan | A working copy nobody else sees: type in cells, drag rows, insert, duplicate, indent, outdent, move, delete, a bulk bar, undo and redo (Ctrl+Z / Ctrl+Y), save as a draft (Ctrl+S), then «Save the plan» | `plan.edit_plan`, `plan.save_draft`, `plan.save` |
| Dependencies | The window «Dependencies: <activity>»: the predecessor, the type (finish to start FS, start to start SS, finish to finish FF, start to finish SF) and the lag in days; or type them in the cell, like `3FS+2`. A «Conflict» badge shows when the dates break one | `plan.edit_dependencies` |
| Dates and scheduling | The date method (manual, or automatic from the durations), calculate now, fit to the project end, data date, schedule by dependencies (moves only what breaks one), link selected, unlink | `plan.edit_plan`, `plan.schedule_deps` |
| Baseline | The «Data and baseline» tab: set the baseline (copies the current dates), send for approval, approve, and open a re-approval cycle with a written reason. **After it is sent or approved the dates and the structure are locked** (error code PLN-10); progress and actual dates can still change | `plan.save` |
| Calendar | In edit mode, «Calendar»: switch weekdays on and off (at least one stays on) and add holidays with a name (a holiday on a day off or twice is refused). Durations, lags and float follow it at once; it cannot change while the baseline is sent or approved (PLN-10) | `plan.edit_plan`, `plan.save` |
| Project start | In edit mode, «Project start»: the day every activity with no predecessor starts from. It must be a working day (PLN-20) and not after the first actual start (PLN-23); it is kept with the plan and becomes the project's start date | `plan.edit_plan`, `plan.save` |
| Plan bands | Under the figures: a red alert when an activity cannot meet its binding date (with a button to go to it), the status band (plan end, critical activities, project start), and the baseline band (state, approval day, the reason when reopened) | `plan.view` |
| Note | A free note (up to 300 characters) on any row, typed in edit mode, shown in the «Note» column | `plan.edit_plan` |
| Import and export | Export a CSV for Excel, MS Project or an empty template; import a CSV or XML: an item is matched by its path, so it is updated and never duplicated, and it opens for editing as a working copy | `plan.import`, `plan.export` |

**Rules:** a dependency goes on an item with nothing under it, and may not point at itself, repeat, or go in a circle. Numbering in the table (`#`) is the row number of the whole plan; a predecessor is typed by it (`3`, `3FS+2`), and the code `1.1.1` is the optional «Code» column. Durations, lags and float count **working days** (Sunday to Thursday unless the calendar says otherwise, holidays excluded); a typed date on a day off is refused (PLN-20). Publishing a plan with a conflict is allowed, with the badge.

#### Dragging on the time chart (edit mode)
With `plan.edit`, in «table and Gantt» or «Gantt» while editing: drag a bar to move it (its length in working days stays), drag its left or right edge to change the start or the end, and drag from the round handle at either end of a bar onto another bar to link them (end→start is finish-to-start; the end you drop on decides the type). The dates in the table follow at once and **Undo** brings them back in one step. Parents, finished or started activities, and everything while the baseline is sent or approved refuse with a short message. In automatic dates a move sets «not earlier than» and is refused if the links need a later start. **Import** offers a downloadable template before you upload your plan.

#### Editing like a sheet (edit mode)
The bar under the table says how many changes are unsaved. Right-click a row for add under, add after, move and delete (each only if your role holds its key). Drag the grip on a column header to resize it (double-click gives the width back); in «table and Gantt» drag the bar between them. Copy cells from Excel or Sheets and paste into a cell: the cells fill to the right and downward; any cell that cannot be taken (a person not on the team, a date that is not a working day, a parent's dates) is refused with its reason and the rest are kept. The project header's progress, planned share and status come from the plan.

#### Colours and blocks of cells
With `plan.edit_plan`, colour rows from the bar over the table (ticked rows) or from a row's right-click menu; each colour may be renamed («Name the colours…», up to 24 characters, saved with the plan). The chart's «Plan colours» option paints each bar by its row's colour (a row with none shows its status) and the key under the chart names the colours in use. Select a block of cells by clicking one and Shift + clicking another, by dragging, or by clicking a column header or a row number; Ctrl + C copies it, a paste fills it (one value fills the whole block), Delete clears it and Ctrl + D fills the first row down. Cells that cannot take the value are refused with their reason and the rest are kept.

### Requests

Approval and information requests between the project team and the owner party. Each has a number in the project («ط-001», never reused), a type (approval or information), a priority (high, medium, low, none), a title, a description, a due date and time (Riyadh time) and attachments. `projects.requests.view` opens the tab; each button has its key in your role in the team.

Where the request stands comes from its steps: a **team approval** goes in progress (team) › approval (owner party) › done; a **team information request** goes new and in progress (owner party) › confirm receipt (team) › done; a request **from the owner party** is awaiting approval (team) › done, or new and in progress (team) › confirm receipt (owner party) › done. The board has four columns: New, In progress, Waiting for approval or confirmation, Done; the table and the cards show the same requests, and the search and the filters (direction, priority, type, held by) feed all three. A line shows «N of M requests». The list refreshes by itself every 30 seconds.

| Action | What happens | Role key |
|---|---|---|
| New request | A window: type, title, description, priority (medium by default), due date and time (17:30 by default), a switch «Shown to the owner party» and attachments | `projects.requests.create` |
| Share with the owner party | The switch in the new-request window and in the request's view; without this key a new request is always shown to the owner party | `projects.requests.share_client` |
| Move to the next step | Only when the step is held by the team | `projects.requests.advance` |
| Record the owner party's reply on its behalf | For a request the owner party holds, when the client answered by phone, in a meeting or in a message and has not opened the portal: «Record acceptance» moves the request on; «Record rejection» (approvals only) needs a written reason, keeps the step and marks the request «Rejected by the owner party» until the team moves it on. Both ask **how the answer reached you** (phone, meeting, message, other) and take an optional note. The log says «Recorded by <name> for the owner party · via <way>», the portal shows «recorded by the project team on your behalf», and the owner party is told by e-mail (when its link is active and notices are on). The same key adds the switch **«Written on behalf of the owner party»** to the request's conversation: the message shows as the owner party's, with who recorded it | `projects.requests.record_owner_reply` (project manager by default) |
| Change the due date | A new day and time and a **reason** (3 characters or more) shown on the request | `projects.requests.change_due` |
| Edit | Title, description and priority of an open request | `projects.requests.edit` |
| Add attachments | The drop box in the request's view; a file opens in a window inside the system | `projects.requests.attach` |
| Cancel | With an optional reason; a cancelled request is closed | `projects.requests.cancel` |
| Delete | After confirming; the number is not given again | `projects.requests.delete` |
| Person in charge of a request from the owner party | A list of the project team | `projects.requests.assign_from_owner` |
| Requests from the owner party | Without this key they do not appear at all | `projects.requests.view_from_owner` |
| Export | Scope, columns and file type | `projects.requests.export` |

The request's view shows the steps with who holds each, the facts, the files and the **action log** (a «View» button beside the title opens a window with the latest five entries and «Show more» for the rest; what was done, by whom, for which side and when). A done or cancelled request cannot be changed. The owner party's own screen, the conversation inside the request and the reminders come in the next stages.

#### The conversation inside a request

In the request's view, a request **shared with the owner party** (or one that came from it) has a conversation: messages in threads, a reply sits under the message it answers, each with its author, a team / owner party mark and its age (the full moment shows on hover). Write text and/or attach up to five files with the paperclip. It refreshes every 30 seconds and stays open after the request is closed. A request not shared with the owner party has no conversation.

| Action | Role key |
|---|---|
| See the conversation | `projects.chat.view` (and `projects.requests.view`) |
| Write, edit **my** message, like | `projects.chat.write` |
| Reply to a message | `projects.chat.reply` |
| Attach files | `projects.chat.attach` |
| Delete my messages / any message | `projects.chat.delete_own` / `projects.chat.delete_any` |

A deleted message that has replies stays as «This message was deleted». Mentioning a person with @ and writing from the owner party's side come later.

#### Due-date notices

Every morning (06:00, Riyadh time) an open request tells, in the app, the person who made it and the person in charge the day before its due date and on the day; when the due date has passed it tells them again and also the project manager. Each notice goes once per due date; changing the due date makes them come again. A request that is done, cancelled or deleted sends none. The notice opens the project's «Requests» tab.

### Costs and spending

**Who sees it:** anyone whose role in the project holds «Costs and spending» (`projects.costs.view`). The figure cards and the «Budget» tab need «Budget tab» (`view_budget`); «Spending items» and «By month» need only `view`.

**The idea:** the budget goes on the **deliverables of the plan** (the level under a stage) from the **expense catalog**, and a budget line is also the spending item, in one of five stages: **planned**, **due**, **spent**, **unsettled**, **cancelled**. Amounts include tax; a cancelled line is not in the budget or in the expected.

**The six figures:** contract value before tax, budget (with the expected = planned + due + spent), spent, due, remaining (with how much of it is only planned), and the expected margin (contract value − budget ÷ (1 + tax rate)).

| Action | Key |
|---|---|
| «+ Budget lines»: pick the deliverable, then several lines in the same form | `budget_add` |
| «Import» beside «Export»: new budget lines from a file (template first; deliverable by its plan number, item from the catalog); a line whose deliverable + item already exist is refused | `import` |
| Edit a line (click the row or the pen icon) | `budget_edit` |
| Delete a line | `budget_delete` |
| Move a line to «planned» or «due» | `set_status` |
| Move it to «spent» or «unsettled» and record the amount spent | `mark_spent` |
| Move it to «cancelled» | `cancel` |
| Export the list | `export` |

**Budget tab:** stage chips with counts, a search over the item, description, beneficiary or deliverable, filters for deliverable, stamp and group, a table or cards view, and a total «N lines without cancelled». **The amount actually spent** is required for «spent» and «unsettled». The same item cannot be on one deliverable twice, and a deliverable with lines cannot be removed from the plan.

**By deliverable:** the third view of the budget: a compact list of deliverables (search, lines, budget, spent, a spending bar and an «Over» mark) and the chosen deliverable in full (four cards, the budget by group, its lines with their stages, edit, delete and «+ Lines»); a deliverable's name in the table opens it.

**Spending items:** cards (lines, budget, spent with its percentage, the biggest) and a table gathered from the catalog by a level switch (by stamp, group or item) with each node's share of the budget, a spending bar and its stages. **By month:** planned, due and spent per month of the expected dates.

### Records

**Who sees it:** anyone whose role in the project holds the «Records» key (`projects.records.view`). Inside the tab each person sees only the kinds their role may view (`risk_view`, `dec_view`, `lesson_view`, `corr_view`).

**The idea:** one list keeps the project's **risks, decisions, stakeholders, meetings, lessons learned and correspondence**, and shows the project's change requests read-only (they are made in «Payments and contract»). Pick the kind first when you add a record; the other fields follow it.

| Action | Key |
|---|---|
| Add / edit / delete a record of a kind | `<kind>_create` / `<kind>_edit` / `<kind>_delete` (kinds: `risk`, `dec`, `stake`, `meet`, `lesson`, `corr`) |
| Import stakeholders from a file (name, e-mail, phone; the template lists the columns) | `projects.stake.import` |
| Complete an action of a meeting | `meet_edit` |
| See the change request rows | `chg_view` (payments) |
| Share a risk with the owner party | `share` |
| Export the list | `export` |

**The list:** search in the title, filters for the kind, the status and the owner, and a table or cards view, newest first. The row shows the kind, the risk grade (high, medium or low from probability × impact, 15 and over is high, 8 and over medium) or the decision status, the owner and the date; a click opens the record, the pen edits it and the bin deletes it after a confirmation.

**Risk:** probability and impact from 1 to 5, a category (schedule, budget, quality, resources) and a mitigation plan. «Close the risk» asks for what was done (or why it is no longer a risk) and keeps who closed it and when; «Reopen the risk» clears it; editing a closed risk keeps it closed. **Decision:** open or decided, with details, and «Ask the owner party to answer» (`share`): the decision then shows in the portal tab «Decisions asked of you» where the owner party **accepts, rejects or comments** (a note is required unless accepting; the answer is final; accepting or rejecting makes the decision «decided»); the answer shows in the decision's details and in the project log. **Lesson learned:** category, phase, what happened and the recommendation (both required). **Correspondence:** a letter / e-mail, a note or meeting minutes, optionally linked to a deliverable of the plan. **Meeting:** a title, a kind (steering committee, progress, team, with the owner party), attendees (team members and the owner party's people), decisions (one per line) and actions (what, who, due day). Its status is computed from its actions: «Complete» when none is open, «Late» when an open one passed its day, otherwise «Open». The **«Open actions»** table under the list shows every action not done yet, earliest day first, a late one marked red; the tick icon (`meet_edit`) completes it and keeps who and when. **Stakeholder:** a person of the owner party (name, e-mail, phone); it is the same person as in the «Stakeholders» tab, which stays the place to give, withdraw or regenerate access. **Change request:** a row for each request of the contract (view only; its number, status and the project manager as owner).

**The owner party's portal:** a risk with «Share with the owner party» on, while it is open, shows in the portal tab «Shared risks» (title, severity, category; never the mitigation plan or the team's owner) once the manager shares the section «Risks».

### Reports

**Who sees it:** everyone whose role in the project holds the «Reports» key (`projects.reports.view`). The internal copy needs `view_internal` and the owner party's copy `view_owner`.

**The idea:** periodic status reports **numbered** (1, 2 …) per project. A report starts as a **draft** whose summary you write and whose status you choose, then is **issued**: its figures are frozen as they were at that moment and it can no longer be edited. To correct an issued report you issue a «corrected report»: a new draft with the same period and text, pointing at the original (one correction draft at a time).

| Action | Key |
|---|---|
| Start a new status report, start a corrected report | `create` |
| Edit the draft (period, summary, sections, comments, detailed views) | `edit` |
| Choose the declared status | `set_status` |
| Delete a draft | `delete` |
| Issue the report | `issue` |
| Share the report with the owner party, or withdraw it | `share` |
| Download the report as a PDF (the copy on screen) | `pdf` |
| Save the issued report in the project files under «Periodic reports» (the copy on screen) | `save_to_docs` |
| Report settings | `settings` |
| Export the list | `export` |

**The list:** search by number, summary or date, filters by report state (draft / issued), declared status and sharing, table or cards; a click on the row opens the report, and the pencil and the bin are for drafts only.

**Status:** you choose it by hand (on track, at risk, off track) and beside it stands the **computed status** as a suggestion: the gap of progress behind plan and the share of late deliverables, with their limits in «Report settings» (default: on track up to 5 points and 10 % late, at risk up to 15 points and 25 %). **The period summary is required** (three letters or more), otherwise «Issue the report» stays disabled.

**The two copies:** the **internal** one never leaves the team and shows the status, progress against plan (with «N points behind plan»), the deliverables and the three latest late ones, the top open risks and the optional sections (payments, costs, change requests, lessons learned, next period, a note after the closing date, attachments). The **owner party's copy** is built by the server: never costs or lessons learned whatever the settings, no gap against plan, only the risks marked as shared, and the optional sections the project settings allow. It shows in the owner portal only once **issued**, «shared with the owner party», and once the manager shares the «Reports» section in the project settings («Owner party»): the «Reports» tab then shows it with the figures it was issued with; withdrawing hides it again; no e-mail is sent.

**Report settings:** the frequency (weekly, every two weeks, monthly), the detail level of the owner party's copy, its optional sections, and the limits of the computed status.

**Detailed reports:** at the top of the tab a switch between «Status reports» and «Detailed reports». The second are **live** tables (read from the project's data every time, never frozen): **Project status** (for each deliverable: progress, planned, start, end and days late), **Risks** (every risk of the project, the highest first), **Payments and collection** (share, amount, due date and billing step, with the total), **Costs** (planned, spent and remaining per line, with the total). Each table has a search, filters (grade, status, shared, late, billing step), a table or cards view, and an Excel or CSV file by the `excel` key. Project status and Risks need the `view` key alone; Payments and collection also needs the key of the «Payments and contract» page, and Costs the key of the «Costs and spending» page (a report never shows what its page hides). The amount is empty for a person without the amounts key.

**Custom report (FR-278):** a third part of the switch, «Custom report», shown only with the `builder` key. Pick a **source** (Plan, Risks, Decisions, Lessons learned, Payments, Costs or Requests; only sources whose page key you hold are offered), then the **columns** (order them, add or remove), **filters** (each field offers the conditions that suit it: contains, is, at least, at most, one of, empty…), a **grouping** (a count and the sums of the number, amount and percent columns per group) and a **sort**. The result shows at once as a table or cards with search, totals, and an Excel or CSV file by the `excel` key; it stops at 5,000 rows and says so. **Save as…** (key `builder_save`) keeps the design by name, private or shared with the team (sharing needs `builder_share`); the creator updates it, and the creator or a holder of `builder_delete` deletes it. A saved report whose source page you cannot read shows locked. The four fixed reports stay as they are.

**What the report carries (plan §27):** «Needed from the owner party» lists the requests the owner party holds now (open, not cancelled), soonest due first, and is frozen when the report is issued. The optional sections you switch on (Payments, Costs, Change requests, Lessons learned) show their figures and rows in the preview, frozen at issue; the owner party's copy never has Costs or Lessons, and only the sections the project's settings allow. **Attachments:** with the section on, the editor of a draft shows a file box (up to five files of 10 MB); an issued report keeps its files as they were, and the owner party reads them in its portal only when the section is allowed for it.

Every detailed report and the custom report also have **PDF** (key `pdf`) and **Save to documents** (key `save_to_docs`, files the PDF under «Periodic reports») in the table's toolbar: the PDF is the table as shown, in the interface language. A status report's window offers its PDF in Arabic and in English.

### Conversations

**Who sees it:** everyone whose role in the project holds the «Conversations» key (`projects.chat.view`).

**What it is:** one place for the project's conversation and for the conversation of **each item of the records** (risk, decision, meeting, lesson, correspondence). **One side of the page** is the list: a search «Search conversations», chips «All», «Unread» and «Mentions of me», a «Mark all as read» button, then «Project conversation» and the record items your role may read, each with its last message, date and unread counter. **The other side** is the open conversation: path and title (with a «Record item» badge and an «Open the item» link for records), the messages with author and time, a separator for each day, a «New messages» line before the first message you have not read, and the writing box. Opening a conversation counts as reading it. On a phone the list or the conversation shows, one at a time.

| Action | Key |
|---|---|
| Write a message | `write` |
| Reply to a message | `reply` |
| Mention a colleague with @ (project team members only) | `mention` |
| Attach a file (up to five) | `attach` |
| Mark all as read | `mark_read` |
| Delete my messages / delete any message | `delete_own` / `delete_any` |
| Mark a message «Visible to the client», or take the mark off | `share_thread` |
| Export the open conversation | `export` |

Only the author edits a message (needs `write`); a deleted message stays a grey line if it has replies under it.

**All conversations of the project in one list (FR-281):** the list holds the project's own conversation, one for each item of the records and one for each request that is shared with the owner party or came from it (and for which you may see the requests tab). Every line shows **where it comes from** («Project», «Records: Risk», «Request ط-001») and a **«View»** button that opens its own place (the item in the records tab, or the request in the requests tab); the source filter above the list narrows by source. A click on the line opens the conversation on the right and you continue it there with the features of its own place: for a request the same replies, likes, files and mentions as in the request window, under the same keys. A request line shows no unread count (requests keep no read marks); it shows the newest message.

**Files in a conversation (FR-281):** each attached file shows its name with two buttons, **View** (opens it in a window inside the system) and **Download**.

**Custom report, saved reports (FR-278):** after «Save as…» the report appears at the top of the tab under «Saved reports»; click its line or «Open» to view it again at any time.

**Forms that cannot be saved yet (FR-281):** the save button of the project forms is never greyed out for something missing: press it and **each missing or wrong field shows its message in red right under it**, and the cursor goes to the first of them; a message goes away as you fix the field. A red «*» beside a field's name means it is required.

**«Visible to the client»:** every message is **closed to the team** by default. Whoever holds `share_thread` sees a «Visible to the client» box (off) in the writing box and a «Show to the client» button under each message, and takes it back with «Hide from the client». The owner party receives only the marked messages, in its portal only (the «Conversations» tab once the «Conversations» section is on in the owner link), read only and with no files: the project conversation and the shared record items only (a shared item shows its title, others show none), mentions appear as names, and a reply to a message that is not visible shows without a link. Deleting a message hides it from the owner party.

**Owner party replies (plan §27):** in its portal the owner party can reply to a message you marked «Visible to the client», inside the same thread (text only, no files, no new threads). The reply shows to the team at once with an «Owner party» badge and the team gets a notice in the bell. A mention of someone notifies them in the bell with a link that opens the thread; «Open the item» on a record thread opens the records tab on that item.

### Targets

**Who sees it:** anyone whose role in the project holds the «Targets» key (`projects.targets.view`). The «Targets» card in «Overview» shows to the same people.

**The idea:** a target is a value to reach for one indicator (for example «24 approved deliverables» or «12 workshops»). It has **one source of progress**, chosen when it is added and never changed after: **the target's works** (achieved = the sum of the achieved quantity of the direct works under it) or **manual entry** (achieved = the value of the latest measurement by date). Progress = achieved ÷ target × 100, rounded and held between 0 and 100, and there is no baseline. The achieved value is worked out, never typed.

| Action | Key |
|---|---|
| «Add a target» | `create` |
| Edit the target or its works (add, edit and delete a work) | `edit` |
| Delete the target with its works and measurements | `delete` |
| Update the quantity of a direct work, record and delete a measurement | `update_achieved` |
| Export the list | `export` |

**The list:** search in the name, indicator or unit, filters for the type (main / supporting), the owner and whether the value is reached, and a table or cards view; main targets first. Columns: the target and its indicator, type, owner, progress («X of Y unit» with a bar and percent), number of works. A click on a row opens the target page. The target form has «Show to the owner party»: only a target switched on shows in the portal tab «Targets» (figures only), once the manager shares the section «Targets».

**The target page:** the progress with its bar, the target's facts (unit, period, owner, note), the «Works of the target» card (work, owner, due date, a late one in red with the word «overdue», status, contribution) and, for a manually measured target, the «Measurements» card (date, value, who recorded it, the latest marked «Latest»).

**Works:** their status is not started / in progress / stalled / done. A **direct** work has a planned quantity (a whole number above zero) and an achieved quantity that is added to the target; an **indirect** one only supports the target. A manually measured target has indirect works only. A work that has an achieved quantity stays direct. The owner of a target or a work comes from the project team.

**Updating the quantity:** a window with the «New achieved quantity» (a whole number, different from the current one) and a note; the target shows the effect as soon as it is saved and the change joins the «Update log» (date, who, from, to, note); a work that was «not started» and now has a quantity above zero becomes «in progress». Every change is written in the project log.

**The target value:** whoever holds `edit` changes it in the edit window and the current progress does not change with it; the edit is recorded with the value before and after (the mandatory reason comes with «Reason for changing agreed values»).

### Payments and contract

**Who sees it:** anyone whose role in the project holds «Payments and contract» (`projects.payments.view`). The contract card and the four figures need «View the contract» (`view_contract`); the money in them (contract value, tax rate, approved changes, current value and each change's value) needs «View amounts» (`view_amounts`), otherwise it shows «—». The change requests need `chg_view`.

**The four figures:** contract value before tax, approved changes (the sum of the value effects of the approved change requests), the current value (contract + approved changes) and the end of the contract.

**The contract card:** number, signing date, duration in months, the owner party, the contracting party, our role and the tax rate. «Add the contract» (`add_contract`) and «Edit the contract» (`edit_contract`) open the same fields as the project form. Once the contract exists its **value and its end date are changed by the project manager only, and every save asks for a reason** (see «Reason for changing agreed values» below); an approved change request no longer changes a value by itself.

**Change requests:** a table or cards with search, a status filter and export (`export`). «+ New change request» (`chg_create`) asks for the title, date, the effect on the value before tax (plus or minus), the effect on the days, the affected deliverables of the plan, the impact assessment and the description. A request is saved as a draft or sent for approval at once.

| Action | Key | When |
|---|---|---|
| New or edit | `chg_create` | a draft only |
| Send for approval | `chg_send` | a draft |
| Approve | `chg_approve` | a sent request |
| Reject | `chg_reject` | a sent request |
| Delete | `chg_delete` | a draft only |
| Cancel | `chg_cancel` | a sent or approved request with no executed item |
| Attach the signed addendum | `chg_addendum` | an approved request (optional) |
| Send to client | `chg_email` | a sent, approved or rejected request (not a draft) |
| See the sends and the «Sent to client» column | `chg_email_log` | after any send |

**Emailing a change request to the client:** the envelope icon on the row, or «Send to client» in the request's details (`chg_email`; not for a draft). The window offers the client's address and the project's stakeholders (all ticked, any can be removed; nobody else can be added), the subject (default «Change request ت-001 on project …»), the message, the «Attach the request's PDF» switch (on by default) and a «Preview» that shows the subject and message with the variables filled: `{{رقم_الطلب}}`, `{{اسم_المشروع}}`, `{{عنوان_الطلب}}`, `{{أثر_القيمة}}`, `{{أثر_المدة}}`, `{{حالة_الطلب}}`. One mail goes to each address, and a copy of the PDF is kept in the project files under «Change log». With `chg_email_log` the request's details show the «Documentation and sending to the client» card with every send (time, sender, addresses, status Sent / Failed, the reason) and the table has a «Sent to client» column; a failed send is repeated with «Send again» to the failed addresses only. Without `view_amounts` the value effect is left out of the text and the PDF.

A click on the row opens its details. A project without a contract shows «Not added» and the add button, and no change requests.

**Payments tab** (`view_pays`): the contract's payments with name, share, amount before tax, deliverables, due date and status («On time» or «Collection late» once the due date has passed), with search, a status filter, table or cards and export (`export`). «Add the payments» / «Edit the payments» (`pays_edit`) opens one form for every payment (name, **amount before tax in SAR**, due date, deliverables): add, delete or change them and save together. A payment is written by its amount and its share of the contract value shows beside it; the total comes with a badge: green «100% = contract value» when it matches to the halala, amber «Remaining X SAR», red «Exceeds the contract value by X SAR» (saving is refused). Saving needs the project's contract. If the contract value changes later the amounts stay as written and a warning shows until you edit them. **Import payments** (`import_payments`): «Import» beside «Export» downloads a template (name, amount, due date, deliverable codes); rows are added after the existing payments and replace nothing; a row naming an unknown deliverable, or taking the total past the contract value, is refused with the reason. **A payment's billing path** (`path_view`): the table has «Billing stage» and «Next step» columns, and the «Payment path» icon opens a window with the payment's five stages in the project's order (deliverables completed, invoice draft, payment invoice, completion certificate, collection confirmation) and their steps. Only the next step can be done, by whoever holds its key (`step_d1` … `step_t2`), and it is recorded with their name and the time; attaching steps (draft, invoice, certificate) take one file; «Confirmation by the client» is optional and can be skipped. «Ask for a change» (`step_d4_object`) on the draft, after it is issued and before the invoice is asked for: the reason is required, the draft goes back to the accountant and the manager's approval and the attached draft are cancelled. The «Take the step back» icon (`undo_step`) takes the step and the ones after it back (not what was moved by hand). The «The payment's stage now» list (`set_stage`) moves the payment to any stage: what is before it counts as done «moved by hand» and what is after it is taken back. The first stage completes by itself when the payment's deliverables reach 100 % in the plan. «Print the draft» and «Print the invoice» (`print_draft` / `print_invoice`) open a preview with the number `DR-…` or `INV-…`, the deliverables, the amount before tax, the tax and the total (amounts need `view_amounts`). A «Contract value · Collected» line shows the sum of the finished payments. A payment whose path has started cannot be deleted before its steps are taken back. Under the table the **collection forecast by month** shows the planned amount (by due month) and the expected one (a late payment moves two months on). Without a contract the amounts are zero and a note says to add it. Amounts need `view_amounts`.

**Billing path card** on the contract tab: the five stages in the order set for this project and its periods; «Set it from the settings» (needs `psettings.invoice_path`) opens the settings tab.

### Reason for changing agreed values

Four agreed values change **only by the project manager's edit, and each save asks for a reason**: the contract value, the contract end date, the payment's percent and a target's value. Nothing changes by itself when a change request is approved.

- **What a change request carries:** items (a title and one or more values: which value, the payment or target it concerns, the new value). The request is a record of what was agreed with the owner party.
- **The reason when you save:** either an **item of an approved change request** (shown as executed with who and when; one item may cover several values; if you enter a value different from the item's, it is marked «partly executed» and the difference is shown), or **«Entry correction»** with a note and an optional file.
- **Cancel** (`chg_cancel`) is allowed while no item of the request was executed. **The signed addendum** (`chg_addendum`) is optional; an executed request without one shows «No signed addendum».
- **The log:** every change keeps the value, before, after, the reason, who and when. The entry corrections are read in **Project settings → «Agreed-values changes log»** (team key `tab_corrections`, export `corrections_export`; project manager by default): before, after, who corrected and when, with the note, for this project only, read only (FR-283).

### The owner party's portal
What the owner party's people see and do, with the address the project manager gave them (`/portal/<secret>`): a page of its own, outside the employees' menu, in Arabic or English, light or dark.

**Sign-in.** The page first shows only the sign-in (no project name before it): the e-mail and the password from the invitation. Any mistake reads the same, and **five wrong passwords lock that person for 15 minutes**, even with the right one; the project manager can open the lock from the stakeholders tab. The session ends after 30 minutes idle, 12 hours at most, on sign-out, and whenever the person's password changes or their access is withdrawn.

**What shows.** A summary (overall progress, what waits for them, what comes in the next 30 days, the latest updates) and then only the tabs the manager shared: **Requests** (the requests marked «Shown to the owner party»), **Plan**, **Payments and contract** (the schedule with amounts and the change requests that were sent) and **Files**. Anything not shared is not there at all.

**What they can do.** On a request whose step they hold: answer it («Approve» or «Done, please continue»), or, for an approval, «Ask for changes» with a reason; start a new request (only while the manager allows it); on a change request awaiting a decision: **Accept**, **Reject** or **Comment** (a reason is required for the last two; a comment leaves it open). Every action is final, is recorded with the person's name, e-mail, time and address, appears in the project log («name (owner party) …») and reaches the project manager, the assignee and the creator as a notice. The window says so before they confirm.

**Conversation.** Each shared request's window holds a conversation: they read the team's messages and their own, write a text message (up to 2000 characters) or answer a message; it is recorded under the writer's name and time and shows to the team in the request's conversation with an «Owner party» badge, and notifies the project manager. They can attach up to 5 files to a message (same size limit and allowed types as the platform), shown to the team and to them as file chips. A «New» badge marks a request the team moved (an action or a message) since they last opened it, and goes away when they open it. When the manager switches on «Notify by e-mail», people with access get a short e-mail with the portal link when a shared request is created, shared, advanced, cancelled, has its due date changed, gets a file, or gets a new team message (never the conversation text). In the preview the manager picks a person from the list to see exactly what that person sees (the badges follow them). The «New request» button shows in the requests card only while the manager has switched on «Let the owner party start requests» in the Owner party tab.

**Plan.** The «Plan» tab opens with tiles: overall progress (average of the leaf rows), late items, items in progress and the next item due. The table is a tree: an arrow beside each stage or deliverable folds and opens it, with «Open all» and «Fold all»; the search (name or number) and the status filter show the matches with the rows above them. The view switch turns the plan into a read-only time chart: bars by date with their progress filled, a «today» line and diamonds for milestones, time running left to right. For the project manager, the «Invitation e-mail» card lists the last 5 invitations at the full page width like the other tables, with «Show all». The attach button in a request conversation is a paperclip icon beside Send, and files keep the names they were uploaded with, Arabic included.

**For the team.** Send the invitation from the Owner party tab (or from a person's row in the stakeholders tab): each person gets a **new password** when it is sent, in the same message or alone in a second one; the log keeps the message as written and the result per person, never a password. «What the owner party sees» in the project header shows the portal exactly as they read it (with your sharing); its buttons open their windows but **nothing is saved or sent**. The change-request e-mail carries the owner link so the client can open and answer the request there.

