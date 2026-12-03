## Clients

The owner parties of projects (a ministry, an authority…). A client has a name, an e-mail and a phone number; its people are recorded as stakeholders inside each project.

![Clients](../images/en/38-clients.png)

### Who sees it

- **View permission:** `clients.view`. Everyone who holds it sees the list of clients and each client's details.
- No platform admin mode is needed.

### What you can do

| Action | What happens | Permission |
|---|---|---|
| View | The eye icon on the row (or a click on the row) opens the details window of the client and its projects, with «Edit» and «Close» at the foot | `clients.view` |
| New client | Opens «New client» and adds a client with a name that is never repeated | `clients.create` |
| Edit | Changes the client's name, e-mail or phone (from the row or from «Edit» in the details window) | `clients.update` |
| Delete | Deletes the client after confirmation; a client with projects is not deleted | `clients.delete` |
| Export | Exports the list (scope, columns, file type) | `clients.export` |
| Import | Adds clients from a file using the template | `clients.import` |

Search by name, e-mail, phone or the names of its projects; the filter is «Projects» (has projects / no projects); the view is a table or cards.

### Fields

| Field | What it is for |
|---|---|
| Client name (required) | The name of the party; never repeated |
| E-mail | Contact e-mail; must be well formed |
| Phone number | Contact phone |

### Workflow

1. A client is added from this page or from the client list inside the project form.
2. It then shows in its list and in the project form to be chosen.
3. On delete the system asks for confirmation: «Confirm delete / “Name” will be deleted. This cannot be undone.», then shows «Client deleted».
4. Success messages: «Client added» when added and «Client saved» when edited.

### Business rules

- The name is required and never repeated («This client already exists»); an e-mail in a wrong format is refused.
- A client with projects is not deleted: the delete is refused at once with «Cannot delete: it has N project(s). Move its projects to another client first.»
- A new client can be added from inside the project form without leaving it (for whoever holds `clients.create`).

### Tips

- Open a client by clicking its row to see its projects before you try to delete it.
- To add a client while writing a project, use «+ New client» at the foot of the client drop-down.
