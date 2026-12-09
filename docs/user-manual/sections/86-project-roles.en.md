## Roles and permissions

The roles given to the members of every project (eight seeded roles). The access scope and the keys of the module's pages are set on the permissions page in System administration. The **keys of each role** (191 keys, one for every page, tab, list, button, field and section inside a project) are shown in the «Keys of the role» card grouped by section, and you set there what the role can do inside the project.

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
| Set the keys of a role | Ticks or unticks a key and it is saved at once; «Select all» and «Clear all» change the whole set | `project_roles.set_keys` |

Choose a role in the list to see its keys card: the title «Keys of «role»», the «Select all» and «Clear all» buttons, a search box («Search for a button, a list or a key») that matches the label, the code or the section and opens the matching sections (nothing found: «No results for the search.»), a note that these are the team keys inside a project with an «Open the permissions page» link for whoever can view that page, then the twelve collapsed sections, each with a «ticked/all» badge and each key with its name, its kind (page, tab, list, button, field, section) and its code such as `projects.plan.view`. Without `project_roles.set_keys` you see the keys but cannot change them. The eight seeded roles come with their default keys, which you can change here. Search the list by role name. No import, and export follows the view key.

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
- The keys are saved with the role and are checked on the project screens when they are built (phase 2); every feature that adds a button, list or tab inside a project adds its key here.

### Tips

- To give an employee platform permissions use the permissions page in System administration, not this page.
