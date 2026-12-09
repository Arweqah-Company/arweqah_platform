## Expense items

A fixed catalog of project expense items with three levels: stamps, then groups, then items, each with a code made by the system. The budget lines of every project are chosen from it, and the statistics of each item across the projects are shown.

![Expense items](../images/en/41-expense-items.png)

### Who sees it

- **View permission:** `expense_items.view`. Everyone who holds it sees the catalog as a tree or a flat table. The budget and spent numbers need `expense_items.stats`.
- No platform admin mode is needed.

### What you can do

| Action | What happens | Permission |
|---|---|---|
| Add | «Add stamp», «Add group» or «Add item» in its place | `expense_items.create` |
| Edit | «Edit stamp / group / item»: changes the name | `expense_items.update` |
| Delete | Deletes the element after confirmation; an element with children or used by projects is not deleted | `expense_items.delete` |
| Numbers | Opens the «Item statistics» window (budget and spent) | `expense_items.stats` |
| Export | Exports the catalog | `expense_items.export` |
| Import | Adds elements from a file | `expense_items.import` |

Search is «Search the item names» (by name or code); the view is a tree or a flat table, with «Open all» and «Close all».

### Fields

| Field | What it is for |
|---|---|
| Name (required) | The name of the stamp, group or item; a «Under: …» line under it shows the parent |

The parent is set by the button you pressed (a new stamp at the top, a group under a stamp, an item under a group).

### Workflow

1. Click **New stamp**, or the add-group button on a stamp, or the add-item button on a group.
2. Type the name then **Save**; «Added» shows. An edit shows «Name saved».
3. Delete asks for confirmation: «Confirm deletion / “Name” will be deleted. This cannot be undone.» then «Deleted».
4. «Item statistics» is a window showing the projects that use the item, with their budget and spent by stage.

### Business rules

- Three levels only; nothing is added under an item.
- The code is made by the system.
- An element with children, or used by a project, is not deleted.
- The budget and spent numbers need `expense_items.stats`.

### Tips

- Use «Open all» to see the whole catalog at once.
