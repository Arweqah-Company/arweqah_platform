## Roles and permissions

The roles granted to the members of every project (eight seeded roles). A role has a name and keys that appear as the project sections are built. The access scope and the keys of the module's pages are set on the permissions page of system administration.

![Roles and permissions](../images/en/42-project-roles.png)

### Who sees it

- **View permission:** `project_roles.view`. Everyone who holds it sees the roles and the number of members of each.
- No platform admin mode is needed.

### What you can do

| Action | What happens | Permission |
|---|---|---|
| New role | Adds a role with a name that is never repeated | `project_roles.create` |
| Rename | Changes the role's name (seeded roles included) | `project_roles.rename` |
| Delete | A seeded role, or a role held by members, is not deleted | `project_roles.delete` |

Search by role name. There is no import, and export follows the view key.

### How to

**New role:** click **New role**, type its name, then **Save**; its keys are set once the project sections are built.
