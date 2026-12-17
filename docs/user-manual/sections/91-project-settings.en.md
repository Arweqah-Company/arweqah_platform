## Settings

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

`edit_details` (edit project details) is held in the role's key list but no button of the settings uses it yet; the project's data is edited from the projects list (`projects.update`).
