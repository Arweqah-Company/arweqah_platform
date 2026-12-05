## The project page

A project opens from the «View» icon or by clicking its row in the projects list. A dark header shows its name, owner, code, start and end dates, current stage, health (on track / at risk / off track) and progress against plan, and under it the tab bar. The «Create the owner link» button is shown but disabled until the owner link is built.

### Who sees it

- **The platform key of each section (read only):** «Overview» `projects.overview.view`, «Files» `projects.files.view`, «Stakeholders» `projects.stakeholders.view`. A person given a section's key sees it and changes nothing in it. «Settings» has no view key in the permissions page.
- **What goes beyond reading is decided by your role in the project's own team** (the «Roles and permissions» page): someone who is not on the team sees the sections they may see and cannot add or edit. A project's manager is added to its team automatically with the first role.
- The bar lists only a section that is built, that you may see and that is not hidden for this project. The plan, requests, payments, costs, reports and conversations come in later releases; records and targets are not built yet.

### Overview

The «Project stages» card: five stages (Setup, Planning, Execution, Archiving, Closing), each with «N of M», the current one shaded. Under the bar a «Current stage» line and the «Move to “next”» button (role key `projects.overview.move_stage`): primary when the stage's list is finished, secondary with «N left (finish or skip them)» while an item remains. Moving is forward only, and a «Last stage» badge shows in the last one. The card needs the role key `projects.overview.view_stages`.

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

A person with access carries the «Link disabled» badge until the owner link is switched on, and «Send an invitation» is off until then.

### Settings

Seven tabs, of which only the ones your role shows appear.

| Tab | What it holds | Role keys |
|---|---|---|
| Team and roles | An add row (employee, role, starts on, «Add member») and a table with change role and remove | `projects.psettings.team`, `team_add`, `team_edit`, `team_remove` |
| Stages and lists | A card per stage and its items: «Mark complete», «Skip» with an optional reason, an «Exceptional item» for this project alone | `tab_stages`, `tick_item`, `stage_skip`, `stage_extra` |
| Billing path | The five stages with their steps and roles, move a stage earlier or later, the effective date, the invoice issue days and the certificate alert | `invoice_path` |
| Owner party | A note: built with the owner portal | `tab_client` |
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
| Import and export | Export a CSV for Excel, MS Project or an empty template; import a CSV or XML: an item is matched by its path, so it is updated and never duplicated, and it opens for editing as a working copy | `plan.import`, `plan.export` |

**Rules:** a dependency goes on an item with nothing under it, and may not point at itself, repeat, or go in a circle. Dates and lags are in calendar days. Publishing a plan with a conflict is allowed, with the badge.
