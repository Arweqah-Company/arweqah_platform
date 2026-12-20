## Projects

Every project with its client, portfolio, manager, stage and status. In this phase a project's basic data and its optional contract data are managed; its inner details (plan, payments, budget…) come later.

![Projects](../images/en/36-projects.png)

### Who sees it

- **View permission:** `projects.view`. Everyone who holds it sees the projects in their scope («Every project in your scope») and the data of any project by clicking its row.
- No platform admin mode is needed.

### What you can do

| Action | What happens | Permission |
|---|---|---|
| View | The eye icon (or a click on the row) opens the project page; without the «Overview» key it opens a window with the project's data | `projects.overview.view` |
| New project | Adds a project (only the name is required) with its contract if any | `projects.create` |
| Edit | Changes the project's data and its contract | `projects.update` |
| Delete | Deletes the project after confirmation | `projects.delete` |
| Export | Exports the list as it shows, with its filters | `projects.export` |
| Import | Adds projects from an Excel or CSV file: download the template first (its drop-downs hold the system's managers, portfolios, clients (a new name can still be typed) and our roles), fill one row per project, upload. A row holds the project and, when any contract cell is filled, its contract (number and value then both required). The portfolio must exist in the system and the manager is found by name; otherwise the row is refused with the reason. A client name the system does not know creates the client. Rows are added, never overwritten; a repeated name or code in the file is refused | `projects.import` |
| New client (inside the form) | «+ New client» at the foot of the client drop-down | `clients.create` |

In the list: the progress column is a bar with «Planned N%» under it, the stage shows as a badge, and the status is a coloured badge (on track / at risk / off track). Search by name, code, client, manager or portfolio; filters: portfolio, stage, status, manager, client and start date from/to, all applied on the server. The export columns come in this order: project name, code, manager, portfolio, client, start, end, stage, progress, status. Import is described in the table above.

### Fields

| Field | What it is for |
|---|---|
| Project name (required) | The name that shows everywhere |
| Project code (Zoho) | The code in Zoho |
| Project manager | Searched by name |
| Portfolio | From the units designated as portfolios |
| Client | The owner party; a new client can be added from the foot of the same list |
| Start and End | The project's dates; the contract term is worked out from them |

**Contract details (optional)** is a box under the fields. It can be left entirely empty and the contract added later from «Payments and contract» inside the project:

| Field | What it is for |
|---|---|
| Contract number | Entered together with the value |
| Contract value before tax (SAR) | Entered together with the contract number |
| Signing date | The date the contract was signed |
| Tax rate (%) | 15 by default |
| Contracting party | For example: Ministry of Transport |
| Our role | Sole contractor / Lead partner / Partner |

### Workflow

1. Click **New project**, type the name and choose what you know.
2. For the client: open the drop-down; if it is not there click «+ New client» at its foot, and the drop-down itself turns into a small form (party name, e-mail, phone, Add / Cancel); once added the client is chosen at once and the list closes, without losing what you typed. This button shows only for whoever holds `clients.create`.
3. If the project has a contract, fill the «Contract details» box; then **Save**.
4. Delete asks for confirmation: «Confirm delete / “Name” will be deleted. This cannot be undone.», then shows «Deleted».

### Business rules

- Only the name is required, and a project can be saved without a contract.
- The contract number and its value go together or are left empty together: «The contract needs its number and its value together, or leave both empty and add it later».
- Once a contract exists its value is locked in this form and changes only by an approved change request (coming in phase 2 under «Payments and contract»).
- A project has one contract. The contract term is worked out from the start and end dates.
- A user sees only the projects in their scope; anything outside it looks as if it does not exist.

### Tips

- If «No projects match the search» shows, change the filters or create a project.
- Do not re-enter an existing client: search for it in the list first.
