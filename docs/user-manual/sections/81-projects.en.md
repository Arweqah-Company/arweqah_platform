## Projects

Every project with its client, portfolio, manager, stage and status. In this phase the basic project data is managed; the inside of a project (plan, contract, budget…) comes later.

![Projects](../images/en/36-projects.png)

### Who sees it

- **View permission:** `projects.view`. Everyone who holds it sees the list of projects and the data of any project by clicking its row.
- No platform admin mode is needed.

### What you can do

| Action | What happens | Permission |
|---|---|---|
| New project | Adds a project (only the name is required) | `projects.create` |
| Edit | Changes the project's data | `projects.update` |
| Delete | Deletes the project after confirmation | `projects.delete` |
| Export | Exports the list as shown with its filters | `projects.export` |

Search by name, code, client, manager or portfolio; filters: portfolio, stage, status, manager, client and start date from/until, all applied by the server. There is no import: a project needs its client, portfolio and manager chosen from the system.

### How to

**Add a project:** click **New project**, type the name and choose what you know (Zoho code, manager, portfolio, client, the two dates), then **Save**. To add a client that does not exist yet click «+ New client» under the client list: it is added and chosen at once without losing what you typed.
