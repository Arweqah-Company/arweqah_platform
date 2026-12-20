## Costs and spending

**Who sees it:** anyone whose role in the project holds «Costs and spending» (`projects.costs.view`). The figure cards and the «Budget» tab need «Budget tab» (`view_budget`); «Spending items» and «By month» need only `view`.

**The idea:** the budget goes on the **deliverables of the plan** (the level under a stage) from the **expense catalog**, and a budget line is also the spending item, in one of five stages: **planned**, **due**, **spent**, **unsettled**, **cancelled**. Amounts include tax; a cancelled line is not in the budget or in the expected.

**The six figures:** contract value before tax, budget (with the expected = planned + due + spent), spent, due, remaining (with how much of it is only planned), and the expected margin (contract value − budget ÷ (1 + tax rate)).

| Action | Key |
|---|---|
| «+ Budget lines»: pick the deliverable, then several lines in the same form | `budget_add` |
| «Import» beside «Export»: new budget lines from a file (template first; its drop-downs hold the plan's deliverables by number, the catalog's items and the stages); a line whose deliverable + item already exist is refused | `import` |
| Edit a line (click the row or the pen icon) | `budget_edit` |
| Delete a line | `budget_delete` |
| Move a line to «planned» or «due» | `set_status` |
| Move it to «spent» or «unsettled» and record the amount spent | `mark_spent` |
| Move it to «cancelled» | `cancel` |
| Export the list | `export` |

**Budget tab:** stage chips with counts, a search over the item, description, beneficiary or deliverable, filters for deliverable, stamp and group, a table or cards view, and a total «N lines without cancelled». **The amount actually spent** is required for «spent» and «unsettled». The same item cannot be on one deliverable twice, and a deliverable with lines cannot be removed from the plan.

**By deliverable:** the third view of the budget: a compact list of deliverables (search, lines, budget, spent, a spending bar and an «Over» mark) and the chosen deliverable in full (four cards, the budget by group, its lines with their stages, edit, delete and «+ Lines»); a deliverable's name in the table opens it.

**Spending items:** cards (lines, budget, spent with its percentage, the biggest) and a table gathered from the catalog by a level switch (by stamp, group or item) with each node's share of the budget, a spending bar and its stages. **By month:** planned, due and spent per month of the expected dates.
