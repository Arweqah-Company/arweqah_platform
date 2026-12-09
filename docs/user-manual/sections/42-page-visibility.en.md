## Page visibility

### What this page is

Here an administrator decides **which pages each role sees**, and can switch a **whole module off for everyone** with one switch. A hidden page leaves the menu and its link shows a 403 page.

### Who sees it

| Item | Detail |
|---|---|
| View key | `pages.view` (View the page visibility page) |
| Default scope | All |
| Platform admin mode | Required |
| Default roles that hold it | Only the built-in «System Admin» role |

### What you can do

| Action | What happens | Permission |
|---|---|---|
| Switch a module off or on (people and structure, career path, performance, tasks, tickets, notices, project management) | Every page of the module disappears from the menu for **every user, administrators included**, and opening its link shows 403; the API refuses its requests too. Switching it back on restores everything at once. Switching off asks you to confirm | `pages.manage_modules` (Switch modules on and off for everyone) |
| Choose a role and untick pages | The role no longer sees them; a person is blocked only if **all** their roles hide the page | `pages.manage` (Hide and show pages for each role) |

### Business rules

- System administration (roles, permissions, settings, audit log) is not a module you can switch off, and this page is outside every module, so you can always switch a module back on.
- A page of a switched-off module appears in the role list marked «Module is off» and cannot be chosen.
- A role that itself manages page visibility always sees the pages hidden by roles, but **not** the pages of a switched-off module.
