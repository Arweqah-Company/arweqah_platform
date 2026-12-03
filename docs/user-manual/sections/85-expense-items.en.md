## Expense items

A fixed catalog of project spending items: stamps, then groups, then items, each with a code made by the system. The budget items of every project are chosen from it.

![Expense items](../images/en/41-expense-items.png)

### Who sees it

- **View permission:** `expense_items.view`. Everyone who holds it sees the catalog as a tree or a flat table. Budget and spending figures need `expense_items.stats`.
- No platform admin mode is needed.

### What you can do

| Action | What happens | Permission |
|---|---|---|
| Add | Adds a stamp, a group or an item in its place | `expense_items.create` |
| Edit | Changes the name | `expense_items.update` |
| Delete | An element with elements under it, or used by projects, is not deleted | `expense_items.delete` |
| Figures | Opens an element's figures (budget and spending) | `expense_items.stats` |
| Export | Exports the catalog | `expense_items.export` |
| Import | Adds elements from a file | `expense_items.import` |

Search by name or code; the view is a tree or a table, with «Open all» and «Collapse all».

### How to

**Add an item:** click **Add**, choose the parent (a stamp or a group), type the name, then **Save**; nothing is added under an item.
