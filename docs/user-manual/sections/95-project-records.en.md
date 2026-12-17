## Records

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
