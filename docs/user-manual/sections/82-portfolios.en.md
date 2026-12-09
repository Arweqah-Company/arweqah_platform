## Portfolios

The units designated as portfolios: each portfolio has a head (the unit head), an operations manager and the numbers of its projects. A portfolio is designated from this page without editing the organization structure.

![Portfolios](../images/en/37-portfolios.png)

### Who sees it

- **View permission:** `portfolios.view`. Everyone who holds it sees the list of portfolios; its numbers (projects, progress, value and spent) need `portfolios.stats`, and opening a portfolio's page needs `portfolios.details`.
- No platform admin mode is needed.

### What you can do

| Action | What happens | Permission |
|---|---|---|
| Open the portfolio | A page with the «Portfolio» badge, the numbers, the cards «Projects health» and «Projects by stage», its projects table and its managers | `portfolios.details` |
| See the numbers | The numbers show in place of dashes | `portfolios.stats` |
| Designate a portfolio | Chooses a unit of the structure to become a portfolio | `portfolios.designate` |
| End the designation | A portfolio with projects cannot be ended | `portfolios.undesignate` |
| Add a manager | Adds a person as portfolio manager or its operations manager; their title in the structure stays as it is | `portfolios.manager_add` |
| Remove a manager | Removes an added manager (the original unit head is not removed from here) | `portfolios.manager_remove` |
| Export | Exports the list | `portfolios.export` |

The default view is cards; the table is the second view. Search by portfolio name, its head or operations manager; the filter is the portfolio head. No import: designation is done on a unit that exists in the structure. Under the list a notice explains that the «This is a portfolio» box is added to a unit on the organization structure page and it appears here from there.

### Fields

**Portfolio card:** the name and the «Portfolio» badge, portfolio head, operations manager, projects, average progress as «n% vs m%» (actual against planned), contracts value, spent, a health bar with the count of each status, and an «Additional managers» line when there are any.

**Designate window:** the unit (from the organization structure; units that are already portfolios are not offered).

**Add a manager window:** the person (searched by name; their title in the structure stays as it is) and the role on this portfolio (Portfolio manager / Portfolio operations manager); they get all the permissions of that role on the portfolio and its projects.

### Workflow

1. A unit is marked as a portfolio from the organization structure, or designated here with **Designate a portfolio**.
2. Its card shows, and the unit head becomes the portfolio head.
3. Open the portfolio: you see «Projects health» (the health bar and the projects behind plan by more than 10 points), «Projects by stage», and the table «Projects in the portfolio».
4. The managers card: unit heads from the organization structure marked «Comes from the organization structure», and added managers marked «Extra · their title in the structure does not change».
5. **Add a manager:** choose the person and the role then **Add**; if the person is not chosen «Choose the person» shows under the field, and any other error shows in the window.
6. **Remove an added manager:** click remove and a confirmation opens: «Remove the extra manager? / “Name” will be removed from the portfolio's managers; their title in the structure stays as it is.» then «The extra manager was removed» shows.

### Business rules

- An extra manager gets the permissions of the portfolio manager (or its operations manager) on this portfolio only, and keeps their original title in the organization structure.
- The original unit head comes from the structure and is not removed from this page.
- A portfolio with projects cannot have its designation ended.
- The portfolio numbers show only with `portfolios.stats`; dashes show instead.

### Tips

- To give someone operations duty or a stand-in, add them as an extra manager rather than changing the structure.
- Click a portfolio's card for its details.
