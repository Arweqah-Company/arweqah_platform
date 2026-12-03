## Clients

The owner parties of projects (a ministry, an authority…). A client has a name, an e-mail and a phone number; its people are recorded as stakeholders inside each project.

![Clients](../images/en/38-clients.png)

### Who sees it

- **View permission:** `clients.view`. Everyone who holds it sees the list of clients and each client's details.
- No platform admin mode is needed.

### What you can do

| Action | What happens | Permission |
|---|---|---|
| Add a client | Adds a client with a name that is never repeated | `clients.create` |
| Edit a client | Changes its name, e-mail or phone | `clients.update` |
| Delete a client | A client with projects is not deleted: its projects are moved to another client first | `clients.delete` |
| Export | Exports the list (scope, columns, file type) | `clients.export` |
| Import | Adds clients from a file using the template | `clients.import` |

Search by name, e-mail, phone or the names of its projects; the view is a table or cards.

### How to

**Add a client:** click **Add client**, type the party's name (required), then **Save**. A client can also be added from the project form with «+ New client».
