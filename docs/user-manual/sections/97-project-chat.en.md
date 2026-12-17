## Conversations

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
