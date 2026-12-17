## Reports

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
