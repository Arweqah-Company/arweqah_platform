## Roles and permissions

The roles given to the members of every project (eight seeded roles). The access scope and the keys of the module's pages are set on the permissions page in System administration. The **keys matrix of each role** (keys generated from the sections of a project) comes in phase 2 with the building of those sections; until then the keys card shows «The keys appear as the sections of a project are built».

![Roles and permissions](../images/en/42-project-roles.png)

### Who sees it

- **View permission:** `project_roles.view`. Everyone who holds it sees the roles and the number of members of each. The line under the title reads: «Every page has a view key, and every menu, tab, button and field has its own key.»
- No platform admin mode is needed.

### What you can do

| Action | What happens | Permission |
|---|---|---|
| New role | Adds a role with a name never repeated | `project_roles.create` |
| Rename | Changes the role's name (seeded ones included) | `project_roles.rename` |
| Delete | Deletes the role after confirmation; a seeded role and a role held by members are not deleted | `project_roles.delete` |

Choose a role in the list to see its keys card, which notes that these are the team keys inside a project, and has an «Open the permissions page» link for whoever can view that page. Search by role name. No import, and export follows the view key.

### Fields

| Field | What it is for |
|---|---|
| Role name (required) | Example: Quality supervisor; never repeated |

The «New role» window carries a notice: «The keys are set after saving, from the list generated from the sections of a project.»

### Workflow

1. Click **New role**, type the name, then **Save**; «Role added.» shows.
2. «Rename the role» is followed by «Role renamed.».
3. Delete asks for confirmation: «Confirm deletion / “Name” will be deleted. This cannot be undone.» then «Deleted».

### Business rules

- A role name is never repeated.
- A seeded role and a role held by members are not deleted.
- The keys of each role are set in phase 2, after the sections of a project are built.

### Tips

- To give an employee platform permissions use the permissions page in System administration, not this page.
