## Requests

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
