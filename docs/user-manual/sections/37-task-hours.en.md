## Working hours

Tasks with their hours: what was worked in the chosen days and in all, and where you log your time on the task itself.

### Views

- **Week** (opens first): your own tasks from «My tasks», projects and tickets, with a box per task for each day Sunday to Thursday (Friday and Saturday only when there is time on them). Type `1.5` or `1:30`, then press Enter or leave the box; it replaces that day's time, and emptying the box clears it. Move between weeks, search, filter by source and export. Coming days, days older than the late-logging window and finished tasks are locked.
- **Calendar:** a month with your hours on each day; press a day to see what was logged and add time to a task.
- **All tasks:** the list below (your hours and those your scope reaches).

### Who sees it

- **View permission:** `tasks.hours_view` («View working hours»). Scopes: own, unit, unit and below, company, all.
- **Default roles:** an employee sees their own hours only; the head of a unit sees the unit and below; company or all by grant (for example HR and the system administrator).
- Nobody but its owner sees a personal task.

### What you can do

| Action | What happens | Permission |
|---|---|---|
| Search | By the task's title or number | `tasks.hours_view` |
| Filter | Days, «Linked to» (ticket / project / not linked), status, person, unit, company, with time only | `tasks.hours_view` |
| Log time | From the row of your task; it lands on the task itself | `tasks.log_time` |
| Export | The list to a file | `tasks.hours_export` |

The list shows as a table or cards. There is no import: time is logged on an existing task, one entry at a time.

### Business rules

- You log time on your own tasks only; a finished task takes no hours.
- One box: `1.5` or `1:30`, at most 24 hours per entry, back-dated within the days the task policies allow.
