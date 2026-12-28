## Tickets

A ticket is the official way to ask another department for something: you choose the department and the kind of request, write what you need, and follow the replies until the ticket is closed. Each ticket has a number such as TKT-000123. The list can be shown as a table, as cards, or as a board with one column per status.

![Tickets](../images/en/08-tickets.png)

### Who sees it

- **View permission:** `tickets.view` («View the tickets page and ticket details»). Default scope: own, meaning the tickets you sent or that are handled by you.
- **Default roles:** the Employee role holds view (own), send a ticket, reply (own), ask to close, confirm or reject closing, close without execution, reopen, and the reply and mention keys. The head role of each unit holds view, reply and reassign at «unit and below», and export.
- No platform admin mode is needed.
- A ticket outside your relation or scope is shown as «not found». Attachments can be downloaded only by people who may see the ticket.

### What you can do

| Action | What happens | Permission |
|---|---|---|
| New ticket | Opens the two-step popup to send a ticket | `tickets.create` (Send a new ticket) |
| Open a ticket | Click the row, or the eye icon, to open its page | `tickets.view` |
| Report a problem | The **bug** button («Report a problem») in the bottom corner of the screen beside the assistant's button, on every page and over every open pop-up window (FR-226) (shown while the administrator has reports on): takes a screenshot of the screen, asks for a line about the problem, and sends it as a ticket of the type the administrator chose; see «Reporting a problem in the platform» below | `tickets.report_problem` (Report a problem in the platform; every role holds it by default) |
| Solve a problem report with Claude | The **Solve with Claude** button on the page of an open ticket of one of the types the owner picked in Settings, a problem report or an ordinary ticket (in the card «Automatic fix»), and the star icon on the ticket's row in the list (shown on every open ticket of one of the types the owner picked, a report or an ordinary ticket, while it has no active run, and to whoever also holds `tickets.fix_with_claude_view`): Claude fixes the problem and the platform follows it step by step; see «Solving a problem report with Claude» below | `tickets.fix_with_claude` (Solve a problem report with Claude (fix, merge and deploy automatically)). **No role holds it by default: the owner gives it to themselves** on the permissions page |
| Run the automatic fix in «dev and live» mode | The mode that merges the fix into production: only someone holding this key may start it, and it is a **personal key for the owner alone**: it is given to one named person only (never to a role or a group: the platform refuses with `PERSONAL_ONLY_PERMISSION`) and only someone who holds it can give it. The check is made on the mode the run will really get: on a server that may not merge into production, a saved «dev and live» runs as «merges into dev», which needs no such key. A person with `tickets.fix_with_claude` but without it sees in the start window that the mode is for the owner only and the «Start the fix» button is locked, and the platform answers 403 if they try (`PROBLEM_FIX_LIVE_FORBIDDEN`); the trial and «merges into dev» modes stay open to whoever holds the start key. Choosing this mode in Settings needs it too | `tickets.fix_live` (Run the automatic fix in «dev and live» mode (merge the fix into main) — given to one named person only (the owner), never to a role or a group). No role holds it by default and none can |
| See the automatic fix card | The card with the steps, the pull requests, why a run stopped and the earlier tries | `tickets.fix_with_claude_view` (View the automatic fix card and its history) |
| Stop an automatic fix | The **Stop** button on the card, while a run is active | `tickets.fix_with_claude_stop` (Stop an automatic fix run) |
| Reply | Writes an answer with files and mentions | `tickets.reply` (Reply to and handle tickets) |
| Answer a reply | Replies to one reply, one level only | `tickets.comment_reply` (Answer a reply inside a ticket) |
| Mention with @ | Names a colleague in a reply | `tickets.comment_mention` (Mention a colleague with @ in a ticket reply) |
| Edit my reply | The **pencil** on your own reply (for 15 minutes after sending it, while the ticket takes replies) opens the text in place; **Save the change** (or Ctrl+Enter) keeps it and the reply shows «edited» | `tickets.reply_edit` (Edit my own reply in a ticket) |
| React to a reply or to a close-request message | The **smiley** under a reply opens six reactions (like, love, care, haha, wow, sad); click one to react, click your own again to remove it | `tickets.reply_react` (React to the replies of a ticket) |
| Request closing | The unit side asks the sender to confirm it was done | `tickets.request_close` (Ask to close a ticket) |
| Confirm it was done | The sender confirms and the ticket is closed | `tickets.confirm_close` (Approve the closing of a ticket) |
| Not done yet | The sender rejects the closing; the ticket returns to the department | `tickets.decline_close` (Reject the closing of a ticket) |
| Send the reply and confirm the closing | In the reply box of a ticket waiting for your confirmation: sends your reply and closes the ticket in one step (a plain «Send the reply» returns the ticket to «open», as a note under the box says) | `tickets.reply` (Reply to and handle tickets) and `tickets.confirm_close` (Approve the closing of a ticket), both |
| Rate the ticket in stars | When you **confirm it was done** (from the ticket page, by moving the card to «Closed» on the Kanban board, or with «Send the reply and confirm the closing») five stars appear; pick the number and press **Confirm and close**, or **Skip the rating** to close without one (optional). Only the sender rates; a ticket closed automatically or «without carrying out» has no rating. The stars go to whoever last held the ticket, else to the department. (Table view: open the ticket by clicking the row, then confirm on its page.) | `tickets.rate` (Rate how a ticket was handled, in stars, when confirming its closing) |
| See the rating | On a closed ticket the **Sender's rating** card shows the sender and the department the stars, whom they are for, and that person's (or the department's) average with the number of rated tickets | `tickets.rating_view` (See the stars of a ticket and the average of the person it went to) |
| Delete my reply | The **Delete** button under your reply (while the ticket takes replies), after a confirmation; its text and files are removed and its place stays, saying «This comment was deleted», so the replies under it stay | `tickets.reply_delete` (Delete my own reply in a ticket (while it takes replies)) |
| Close without carrying out | The department closes it, explaining why | `tickets.close_without_execution` (Close a ticket without executing it) |
| Reopen | The sender reopens a closed ticket within the allowed days | `tickets.reopen` (Reopen a closed ticket) |
| Delete | Hides a ticket and its replies from everyone after a confirmation (any status); the record stays in the database and the audit log says who deleted it. Shown as a **trash icon on the row** of the list and as a button on the ticket's page, where your scope reaches the ticket's department; with the key at the narrowest scope («own») you delete only the tickets **you sent** | `tickets.delete` (Delete a ticket); not held by the «Employee» role, held by the head role of every unit for its unit and below |
| Choose handler | On a ticket whose type has several handlers and that nobody has taken, the unit head picks one of that type's handlers; the ticket becomes theirs, they are notified, and it disappears from the other handlers | `tickets.choose_handler` (Choose who answers a ticket among the handlers of its type) |
| Reassign | The ticket's assignee or the head of its unit hands an open ticket to another employee; the reason is optional and logged | `tickets.reassign` (Reassign a ticket to another employee) |
| Quick reply | On the board, a short reply from the card | `tickets.reply` |
| Move a ticket between the board's columns (FR-227) | Drag the card by its handle (or choose the column in the «Move ticket … to» menu under the handle, for the keyboard and the phone) to the column you want; the action's window opens with an **optional message**: **Open → Waiting for confirmation** = ask to close (`tickets.request_close`); **Open → Closed** = close without execution (`tickets.close_without_execution`), which the handling unit does; **Waiting → Closed** = confirm the closing for the sender (`tickets.confirm_close`) or close without execution for the unit; **Waiting → Open** = decline the closing for the sender (`tickets.decline_close`); **Closed → Open** = reopen for the sender within the window (`tickets.reopen`). A card with no move your keys allow has no handle and no menu, and whatever the server refuses (out of your reach, window over) shows in the window and the card stays. | The same action keys |
| Archive closed tickets (FR-233) | **Archive closed** in the page header hides from **your own** lists every closed ticket the current tab, search and filters show, after a window that says how many; the **archive icon** on a closed row or on a closed card of the board (and the **Archive** button on a closed ticket's page) does the same for one ticket; tick the boxes of several closed tickets (table, cards or board) and press **Archive selected** in the bar that appears to archive just those (FR-244). Nobody else's lists change: the sender and the handler still see it | `tickets.archive` (Archive closed tickets). Its reach (FR-245): **own** (the default for an employee) = tickets you sent, handle, or of a desk you manage; **unit and below** (the default for a unit head) = also those of the people in your unit and below; **all** (the system administrator) = the whole company. A ticket you see outside this reach has no archive icon or box |
| See my archive | **Archive** in the page header shows your archived tickets as a table or cards (no board: nothing moves there); **Current tickets** goes back | `tickets.archive_view` (View my archive of tickets) |
| Restore from the archive | The **restore icon** on a row of the archive (or **Restore** on the ticket's page) brings the ticket back to your lists | `tickets.restore` (Restore a ticket from my archive; the same reach as archiving) |
| Export | The «Export» button of the list's toolbar: choose the scope (the tickets on this page, or all the results of the tab, search and filters you have on), the columns and the file type (Excel, CSV). The file holds the number, title, **the ticket's text**, department, type, sender, handler, status, priority, needed-by date, send date and last activity. You export only the tickets you can see, never more | `tickets.export` (Export the ticket list); not held by the «Employee» role, held by the head role of every unit |

The tickets list has no import button. Tickets are sent one by one from the popup, not from a file.

### How to

**Send a ticket**

1. Click **New ticket**.
2. Step 1: type in «What do you need?», or narrow by department and kind (regular or personal). Choose the view «By department» or «Compact list». In the compact list each kind shows its **description** on one line under its name (cut with «…», full text on hover), preceded by the department's name while «All departments» is chosen; a kind with no description shows the department's name instead. Click the kind you want.
3. Step 2: write the title (required) and the details, choose the needed-by date, mark the ticket urgent if needed, and attach up to 5 files.
4. Press **Send** (or `Ctrl+Enter`). The message «The ticket was sent» appears and the ticket gets its number.

**Answer a ticket you handle**

1. Open the **Unit inbox** tab and click the ticket.
2. Write in «Your reply», attach files if needed, and click **Send reply**.
3. When the work is done, click **Request closing** and add an optional message.

**Close a ticket you sent**

1. Open the ticket from the list (click its row). If the department asked to close, you see **Confirm it was done** and **Not done yet**.
2. Click **Confirm it was done** to close it, or **Not done yet** to send it back open with your message.
3. If the ticket is closed and you still need it, click **Reopen** (the page shows how many days are left).

**Choosing the handler (unit heads):** when a ticket's type has several handlers and nobody has taken it (their names show under «Responsible») the **Choose handler** button appears for whoever holds the key and whose reach includes the ticket's unit. You can pick only one of the type's handlers: the ticket moves to them, they are notified, and it disappears from the other handlers' lists, who can no longer open or answer it. Likewise whoever answers first, before any choice, takes the ticket and it disappears from the rest. The head of every unit holds the key automatically for their unit and below.

**Reassigning (the assignee and unit heads):** on an open ticket click **Reassign**, search a name or number, choose the person and write a reason if you like. A system account with a unit appears too. The ticket moves to them, they are told, and the log shows who handed it to whom. A button that cannot act now says why when pressed.

**Find tickets**

1. Use the search box (title, details or number) and the filters: unit, type, assignee, status.
2. Group by assignee, status, unit or type, and switch between table, board and cards.
3. **Order** the tickets with the «Order» list: **Last activity** (the default, latest first), **Newest first** or **Oldest first** (by the day the ticket was sent), or **Oldest activity first** to find the ones nobody touched. The order applies to the table, the board and the cards, inside every group, together with the search and the filters, and an export keeps it. It is not remembered: every visit opens on the last activity.

### Fields (form inputs)

**New ticket, step 1: choose what you need**

| Field | What it means / what to type | Required | Allowed values / rules |
|---|---|---|---|
| What do you need? | Search box over the types of every department. Type a few words («laptop», «certificate») and the matching types appear. | No | Free text; only narrows the list. |
| Department | Narrows the list to one department. The department decides who receives the ticket. | No | A department that receives tickets; «All units» shows all. Paused departments are shown disabled with the reason; stopped ones are not shown. |
| Kind of request | Regular requests or personal ones (complaints, private matters). | No | All kinds / Regular / Personal. |
| By department / Compact list | Only changes how the types are displayed. | No | Two views. |
| The type (click a card or row) | The kind of request. It fixes the department, the people who handle it (the type's handlers, otherwise the department manager), the usual duration, and whether the ticket is personal. | Yes | An active type of an available department. |

**New ticket, step 2: the ticket**

| Field | What it means / what to type | Required | Allowed values / rules |
|---|---|---|---|
| Instructions for this type (read-only box above the fields) | What the unit asks you to include in a ticket of this type so it is easy to answer (for example, a screenshot of the problem). Read it before you write; it appears only when the type has instructions and never blocks sending. | No | Formatted text written by the unit leader. |
| Title | A short line the handler reads first and the list shows. | Yes | 1 to 200 characters. Message when empty: «Write a title for the ticket.» |
| Details | The full request: what you need, and everything the handler needs to act without asking again. | No | Up to 5000 characters. |
| When do you need it | The needed-by date. It drives the «Overdue» mark once it passes. | Yes | A date not earlier than today plus the department's minimum lead in working days; otherwise «The earliest date this unit accepts is …». It is pre-filled with today plus the type's usual time (or the department's) in working days. |
| Priority | Marks the ticket as «Urgent»; the mark shows in lists and on the board so the handler sees it first. | No | Switch: Normal (default) or On. |
| Ticket attachments | Files that support the request (drag them in or click to browse). | No | Up to 5 files, each up to the size the administrator set (10 MB until changed); Word, Excel, PowerPoint, images, PDF and CSV. Each chosen file shows as a thumbnail (a picture) or a file icon: click it to open it full size and check it before sending. The files must be your own uploads. |

Pressing **Change** at the top of step 2 returns to step 1 without losing what you typed. The sender and the department are never typed: they come from you and from the chosen type.

**Reply box (on the ticket page, and «Quick reply» on the board)**

| Field | What it means / what to type | Required | Allowed values / rules |
|---|---|---|---|
| Your reply | The text of your answer; the other side is notified (by number and department only, never the text). | Yes | 1 to 5000 characters. Type `@` to mention a colleague (needs `tickets.comment_mention`): the person is notified, also by e-mail. |
| Mention (@) | Brings a colleague into the conversation. A mentioned person can read and answer, nothing more. | No | Active employees of the ticket's company. In a personal ticket only the sender and the assignee. |
| Answer this reply | Answers one earlier reply (needs `tickets.comment_reply`); the person you answer is notified. | No | One level only: an answer to an answer is filed under the first reply. |
| Ticket attachments | Files with the reply. | No | Up to 5 files. |
| Edit your reply | The new text of your own reply, in the box that opens in place of the text. The files stay as they were. | Yes | 1 to 5000 characters; within 15 minutes of sending; `@` as in the reply box (a name that was already in the reply needs no key). |

**Message box of the close actions (Request closing, Confirm it was done, Not done yet, Close without carrying out, Reopen)**

| Field | What it means / what to type | Required | Allowed values / rules |
|---|---|---|---|
| Message (optional) | A note kept in the ticket history and sent with the action: what was done, why it was not done, why you reopen. | No | Up to 5000 characters. |

### Reporting a problem in the platform

Something does not work? Press the **bug** button («Report a problem»): it is always in one place, the bottom corner beside the assistant's button, and stays there over any open pop-up window (pressing it does not close the window), so a problem inside a pop-up can be reported with the pop-up in the screenshot (it appears only while the administrator has «Report a problem» switched on in Settings → Problem reports).

1. A **screenshot of what the window shows** is taken from the page itself (no permission to give). Password fields are left out.
2. A window shows the screenshot (click it to see it full size), a box **What is the problem?** (optional, up to 1000 characters) and a line saying what goes with the report: the page name, the browser, the window size, the language, the theme and the last errors; the content of the page is not sent, only the screenshot.
3. **Report title** (optional; empty = the page's name) and **What is the problem?** are yours to write. Press **Analyse with the AI** (it appears when the administrator switched the analysis on and an AI service is on) and the AI writes the title and the description for you from your note, the page details and, only if the administrator allowed it, the screenshot; **read them and change what you want** before sending. Nothing is analysed unless you press the button.
4. Untick **Attach the screenshot** to send the report as text alone. If the administrator allowed the AI service to see screenshots, a warning says so while the box is ticked.
5. **Send the report.** A ticket of the chosen type is made **in your name**: you follow its replies in «My tickets» like any ticket, and the department's handlers receive it in their unit inbox. A notice gives its number with a button to open it.
6. If the AI is off or fails when you press its button, a message says so and you write the description yourself; sending never depends on it.

| Rule | Value |
|---|---|
| Who may report | Whoever holds `tickets.report_problem` |
| Limit | The number of reports an hour the administrator set (default 10, 1 to 60); past it, wait a little |
| Refused | While the button is off or the chosen type is no longer usable; with a screenshot that is not yours |

The administrator sets all of this in **Settings → Problem reports** (see the Settings page).

### Solving a problem report with Claude

The owner can send to Claude an open ticket of one of the types the administrator picks in Settings → Problem reports → Automatic fix (a problem report or an ordinary ticket; for an ordinary ticket Claude reads its title, text, replies and type), which looks for the cause in the code, fixes it and prepares the change. Nobody else sees the button or the card: the four keys of this feature are given to no role.

1. Open the ticket. If the automatic fix is on, GitHub is connected and the ticket is open, the card **Automatic fix** shows the button **Solve with Claude**.
2. A window names the ticket and says in plain words how far this run may go: **trial** (only opens a pull request, nothing is merged or published), **merges into dev** (after the checks pass, the fix is merged and published on the staging environment), or **merges into dev and live** (also into production). The report text and the page details are sent to Claude through GitHub; the screenshot is not. Press **Start the fix**: pressing it is the order for this fix and no other.
3. The card shows the steps (sent to GitHub, Claude is fixing, pull request into dev, merged into dev, then the same for live in the third mode, and the answer on the ticket), the one working now, who started it and when, the links of the pull requests and the entry the run wrote in the fixes log, and it refreshes by itself every 15 seconds while a run is active. **Stop** cancels the run on GitHub (it asks first: a merge that already happened stays).
4. When the run ends, everyone who holds `tickets.fix_with_claude_view` and whoever pressed the button get a notice that opens the ticket: solved, solved but needs a look, or could not finish.
5. On a finished fix, the ticket gets Claude's explanation in plain language as a **request to close**, written in the name of the person who pressed the button; the employee who sent the report confirms or rejects it as for any closing. If the run could not finish, the employee reads only a short neutral line and the reason stays on the card.

| Rule | Value |
|---|---|
| One run at a time | A ticket cannot start a second run while one is active |
| Daily limit | The number the administrator set (default 5) for all tickets together, from midnight Riyadh time |
| What is never merged by itself | A change to the workflows, the scripts, the dependencies or the database migrations; a change larger than the limits; a fix without a test that failed before it. The run stops and waits for a person |
| After the merge | The fix stays: **Stop** does not undo a merge that already happened |

The administrator sets this in **Settings → Problem reports → Automatic fix** and **Settings → GitHub** (see the Settings page).

### Workflow

**How the page reads:** the conversation comes first, each reply like a comment on a post (the writer's picture beside a bubble; under it the reactions, **Reply**, **Edit** and **Delete** for whoever may), then the reply box, and last the **ticket history** (every step, opened from its button). Clicking the **name of an attached file** opens it in a viewing window (images, PDF, Word, Excel); the small download icon beside it saves the file.

**What happens when someone raises a ticket**

1. **The sender** clicks **New ticket**, chooses the type, writes the title and details, picks the needed-by date, marks it urgent if needed, attaches files and presses **Send**. The system checks that the department is receiving (active, started, with a manager), that the date is not too early, and that the files are the sender's own.
2. The ticket gets its number (TKT-000123), status **Open**, and appears in the sender's «My tickets» tab. The history gets the entry «The ticket was sent». (On the ticket page «Conversation and replies» holds the replies and the message written with a step (closing requested, «Not done yet», closed without being carried out, reopened), headed with the step, so the sender reads the closing message there; every other step is in the **History of the ticket** section at the bottom: the **View history** button opens a window with a table: number, date and time, by, event and details: the message that came with it, the files and the person the ticket was handed to.)
3. **The handlers are told** (in the app and by e-mail): the type's handler, or all of them when it has several (the ticket then has no assignee yet, shows in every handler's «Unit inbox», and the first one to reply becomes its assignee), or the department manager when the type has no handler. The notice carries only the number and the department. The ticket appears in the handler's «Unit inbox» tab with the mark «New» until somebody from the unit answers.
4. **The handler** (the assignee, the department manager, or someone whose reply scope reaches the department) opens the ticket and answers with **Send reply**. The first answer from the unit's side records the first response time. The sender is notified of each reply and answers in the same way (`tickets.reply`).
5. When the work is done the handler clicks **Request closing** and may add a message. The status becomes **Waiting for closing confirmation**, the sender is notified (also by e-mail, with the number and the department only), your message appears in the sender's **Conversation and replies** headed «Closing of the ticket was requested», and the clock for automatic closing starts.
6. **The sender** chooses one:
   - **Confirm it was done**: the ticket closes («confirmed by the sender»).
   - **Not done yet**: the ticket returns to **Open** with the sender's message, and the unit is notified.
   - Writes a reply with «Send the reply»: the ticket also returns to **Open** and the closing request is cancelled. With **«Send the reply and confirm the closing»** the reply is sent and the ticket is **closed** (confirmed by the sender) in one step; it works even for a sender who also manages the receiving department.
   - Does nothing: after the department's automatic-close days the system closes it («automatically») and tells both sides.
7. If the unit cannot or will not carry out the request, the handler clicks **Close without carrying out** with the reason; the sender is notified.
8. **After closing** the sender may click **Reopen** during the department's reopen window (the page shows the days left). The ticket returns to **Open** and the unit is notified.

| Status | Meaning | Who can move it (permission key) | Moves to |
|---|---|---|---|
| Open | The ticket is with the unit, being handled | The unit side (assignee, department manager, or reply scope): `tickets.request_close`, `tickets.close_without_execution` | Waiting for closing confirmation; Closed (without being carried out) |
| Waiting for closing confirmation | The unit says it is done and waits for the sender | The sender: `tickets.confirm_close`, `tickets.decline_close`, or a reply. The unit side: `tickets.close_without_execution`. The system: automatic close | Closed (confirmed by the sender); Open; Closed (without being carried out); Closed (automatically) |
| Closed | Finished: «confirmed by the sender», «automatically» or «without being carried out». It takes no new replies | The sender: `tickets.reopen`, only inside the reopen window | Open |

Replying never changes the status by itself, except a sender's reply while the ticket waits for closing confirmation (it returns to Open).

**Automatic things**

- **Automatic closing:** a durable timer starts when closing is requested and ends after the department's automatic-close days (default 4, calendar days). It does nothing if the ticket moved on meanwhile, and it is cancelled by any other change.
- **Stale notice:** every morning at 06:00 (Riyadh time) the system tells the unit (assignee, and the manager unless the ticket is personal) about open tickets with no activity for the department's stale days (default 14), once per quiet period. The «Overdue» and «Stale» marks are computed on the screen from the needed-by date and the last activity.
- **Notifications:** sending (to the handler, with e-mail), replies, mentions (with e-mail), answers to a reply, closing request (to the sender, with e-mail), close without carrying out, reopening, decline of closing and automatic close (both sides, with e-mail). Confirming closes silently. Nobody is notified of their own action.
- **Audit:** every step is recorded in the audit log (sent, replied, close requested, declined, confirmed, auto-closed, closed without execution, reopened).
- **Concurrency:** if two people act on the same ticket at once, the second action is refused and must be repeated.

**What each person sees**

- **The sender** sees the tickets they sent in «My tickets», with the full conversation and the buttons that fit the status (reply, confirm, not done yet, reopen).
- **The handler** sees the tickets assigned to them, or those of the department they manage or whose reply scope they hold, in «Unit inbox».
- **The unit head** (with the head role at «unit and below») sees and answers the tickets of the unit and below, and the people's tickets in «My team». A personal ticket is seen only by its sender and its assignee, not by the head or by platform administrators merely because of that role (a head who is the sender or the assignee sees it as such).

### The list, the type's fields, and tasks

- **Open first:** open tickets, then waiting for confirmation, then closed (faded), each by latest activity, with a «not closed» filter. The unit inbox has an **«Assigned to me»** button (with the count) that keeps yours only.
- **Fields of the type:** a type may ask for extra fields (text, one or many choices, number, date, yes/no, file, link). Required ones are starred; they show on the ticket and in the export, and can be searched and filtered.
- **Raised for:** when the type allows it choose yourself, your unit or your project; only your own units and projects appear, and their manager follows the ticket like the sender.
- **Urgent:** switching «Urgent» on makes the reason required (up to 500 characters).
- **Ticket page:** the details and the action buttons sit in one card, beside the tabs **Comments**, **Tasks** and **Log**. The **Log** lists in order everything added to the ticket: its steps, comments, uploaded files and tasks (for who sees the ticket's tasks).
- **Tasks of a ticket** (`tickets.create_task`, the assignee and the head of its unit): on the Tasks tab press **New task** for someone of the unit or below; it appears in their «My tasks». The ticket's hours are the sum of its tasks' hours. Asking to close with open tasks warns and allows. The sender sees neither tasks nor hours.

### Business rules

- Tabs: **My tickets** (tickets I sent), **Unit inbox** (tickets assigned to me, or to my department if I manage it, or by my reply scope), **My team's tickets** (those of the people in my view scope). A tab appears only if you have something in it. (FR-38)
- Statuses: **Open**, **Waiting for closing confirmation**, **Closed**. A closed ticket shows how it ended: by sender's confirmation, automatically, or without execution. Marks: urgent, overdue, stale, new (nobody answered yet), personal.
- A ticket cannot be edited after it is sent. The conversation continues with replies until closing.
- **Sending is refused** when the department's reception is paused or stopped, when it has not started yet, or when it has no manager. A department that is stopped is not offered at all. (FR-37)
- The needed-by date cannot be earlier than the department's minimum lead time; the form tells you the earliest date.
- **Life cycle:** (FR-39)

| Action | From | To | Who |
|---|---|---|---|
| Request closing | Open | Waiting for closing confirmation | the unit side (assignee, department manager, or whoever handles the department by reply scope) |
| Confirm it was done | Waiting for confirmation | Closed (confirmed) | the sender |
| Not done yet | Waiting for confirmation | Open | the sender |
| Sender replies | Waiting for confirmation | Open | the sender |
| Close without carrying out | Open or waiting | Closed (not executed) | the unit side |
| Automatic close | Waiting for confirmation | Closed (automatic) | the system, after the desk's days with no answer |
| Reopen | Closed | Open | the sender, within the reopen days |

- Default durations of a department: usual completion 3 working days, automatic close 4 days after the close request, reopen window 7 days, stale after 14 days. Each department can change them (see Ticket setup). Working days exclude Friday and Saturday. Only the usual completion time and the earliest date are counted in working days; automatic close, the reopen window and the stale period are calendar days. (FR-41)
- **Personal tickets** (complaints and personal matters) go straight to the person assigned to that type. They are hidden from the unit manager and from platform administrators; the figures count them but never list them. (FR-38)
- Replies: up to 5 files each, text up to 5000 characters, one level of answers to a reply. In a personal ticket only the sender and the assignee can be mentioned. Previews open for images, PDF, Word, Excel and CSV (a CSV is drawn as a table, in UTF-8 or Excel's Arabic encoding).
- Notices (in the app, and by e-mail for important ones) carry only the ticket number and the department, never its text. The person you mention is told, and so is the person whose reply you answer. (FR-39)
- **Editing my reply:** only the author, for 15 minutes after sending, and only while the ticket takes replies (a closed ticket does not). After that the pencil disappears and the API refuses. The reply keeps its place, files and answers and shows «edited»; the mentions are recalculated by the reply rules and **only people newly named are told**. The audit log records the edit without the text. (FR-205)
- **Reactions:** anybody who can see the ticket and holds `tickets.reply_react` reacts to a **reply**, or to the **message written when closing was asked, refused or done without execution** (not to a step with no message) (FR-219), with one of six reactions, **one per person per reply**: choosing another replaces it and choosing yours again removes it. Each reaction shows as a chip with its count; your own is highlighted and **the names appear when you hover** (up to 20 names; the count is complete). A person without the key sees the chips but not the smiley. A closed ticket still takes reactions. The author of the reply gets **one notice per new reaction** (in the app); changing or removing a reaction, or reacting to your own reply, tells nobody. (FR-206, FR-207)
- **Archive (FR-233):** only a **closed** ticket can be archived (an open one is refused). The archive is **yours**: it never hides the ticket from the sender, the handler or the unit. The platform also takes a closed ticket out of **everyone's** lists after the number of days set in Ticket setup (30 at first, counted from the closing; from your restore if you took it back), and a **reopened** ticket returns to everyone's lists. A ticket in the archive is still opened by its link and its notices still reach you. «Archive closed» takes only the closed tickets of the tab, search and filters you have on.
- Two people changing a ticket at the same moment: the second action is refused and must be repeated.

### Tips / common problems

- You cannot find the department you want: it may be paused, stopped, not started, or without a manager.
- You see no «Unit inbox» tab: no tickets are assigned to you or your department.
- The «Reopen» button vanished: the reopen days are over; send a new ticket.
