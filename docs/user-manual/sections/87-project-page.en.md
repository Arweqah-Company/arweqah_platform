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
