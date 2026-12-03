## Portfolios

The units designated as portfolios: each has a manager (the unit's head), an operations manager and the numbers of its projects. A portfolio is designated from this page without changing the organization structure.

![Portfolios](../images/en/37-portfolios.png)

### Who sees it

- **View permission:** `portfolios.view`. Everyone who holds it sees the list of portfolios; its numbers (projects, progress, value, spending) need `portfolios.stats`, and opening a portfolio page needs `portfolios.details`.
- No platform admin mode is needed.

### What you can do

| Action | What happens | Permission |
|---|---|---|
| Open a portfolio | A page with four numbers, its projects table and its managers | `portfolios.details` |
| See the numbers | The numbers show instead of a dash | `portfolios.stats` |
| Designate a portfolio | Chooses a unit of the structure to become a portfolio | `portfolios.designate` |
| End a designation | A portfolio with projects cannot be ended | `portfolios.undesignate` |
| Add a manager | Adds a person as portfolio manager or operations manager; their title in the structure stays | `portfolios.manager_add` |
| Remove a manager | Removes an added manager (the unit's own head is not removed here) | `portfolios.manager_remove` |
| Export | Exports the list | `portfolios.export` |

Search by portfolio, manager or operations manager; filter: portfolio manager. There is no import: a designation is made on a unit that already exists in the structure.

### How to

**Designate a portfolio:** click **Designate a portfolio**, choose the unit (units that are already portfolios are not offered), then **Designate**. **Add a manager:** open the portfolio, click **Add a manager**, choose the person and the role.
