## Stage lists

The items of the checklists of the project's five stages (Foundation, Planning, Execution, Archiving, Closure). Each item is free, or linked to a document type or to a platform condition, so it completes by itself inside the project. The lists appear inside every project, in its settings.

![Stage lists](../images/en/40-stage-lists.png)

### Who sees it

- **View permission:** `stage_lists.view`. Everyone who holds it sees the items and each item's details.
- No platform admin mode is needed.

### What you can do

| Action | What happens | Permission |
|---|---|---|
| New item | Adds an item at the end of its stage | `stage_lists.create` |
| Edit | Changes the stage, the name or the link | `stage_lists.update` |
| Delete | Deletes the item after confirmation | `stage_lists.delete` |
| Export | Exports the list | `stage_lists.export` |
| Import | Adds items from a file (with no link) | `stage_lists.import` |

The default view is a card per stage (its number, its name and an «N items» badge); the table is the second view. Each card shows five items, then «Show more (N)» and afterwards «Show less». Each item shows its name and under it the link line: «Uploaded file: document name», or the condition text, or «No link». Search by item or link; filters: the stage and the link kind.

### Fields

| Field | What it is for |
|---|---|
| Item name (required) | Example: Contract uploaded |
| Stage | One of the five stages |
| Link | «No link», «Uploaded file under a document type» or «Platform condition»; with the first two the document type or the condition is chosen |

### Workflow

1. Click **New item** and the window «New item in a stage list» opens; for an edit its title is «Edit item».
2. Type the item name, choose the stage and the link, then **Save**; «Item added.» or «Item saved.» shows.
3. Delete asks for confirmation: «Confirm deletion / “Name” will be deleted. This cannot be undone.» then «Item deleted.».

### Business rules

- A linked item cannot be marked complete before what it is linked to (the file or the condition) exists.
- A new item is added at the end of its stage.
- Items imported from a file come with no link.

### Tips

- Open «Show more» in a stage card to see all its items.
- For a quick review by columns switch to the table view.
