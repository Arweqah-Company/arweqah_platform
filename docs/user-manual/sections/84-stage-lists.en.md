## Stage lists

The items of the five stage lists of a project (setup, planning, execution, archiving, closing). Each item is free or linked to a document type or a condition of the platform, so it completes by itself inside the project.

![Stage lists](../images/en/40-stage-lists.png)

### Who sees it

- **View permission:** `stage_lists.view`. Everyone who holds it sees the items and the details of each.
- No platform admin mode is needed.

### What you can do

| Action | What happens | Permission |
|---|---|---|
| Add an item | Adds an item at the end of its stage | `stage_lists.create` |
| Edit | Changes the stage, the name or the link | `stage_lists.update` |
| Delete | Deletes the item | `stage_lists.delete` |
| Export | Exports the list | `stage_lists.export` |
| Import | Adds items from a file (without a link) | `stage_lists.import` |

Search by item, stage or link; filters: the stage and the link kind.

### How to

**Add an item:** click **Add item**, choose the stage, type the item and choose the link if any (a document or a condition), then **Save**.
