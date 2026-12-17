## Targets

**Who sees it:** anyone whose role in the project holds the «Targets» key (`projects.targets.view`). The «Targets» card in «Overview» shows to the same people.

**The idea:** a target is a value to reach for one indicator (for example «24 approved deliverables» or «12 workshops»). It has **one source of progress**, chosen when it is added and never changed after: **the target's works** (achieved = the sum of the achieved quantity of the direct works under it) or **manual entry** (achieved = the value of the latest measurement by date). Progress = achieved ÷ target × 100, rounded and held between 0 and 100, and there is no baseline. The achieved value is worked out, never typed.

| Action | Key |
|---|---|
| «Add a target» | `create` |
| Edit the target or its works (add, edit and delete a work) | `edit` |
| Delete the target with its works and measurements | `delete` |
| Update the quantity of a direct work, record and delete a measurement | `update_achieved` |
| Export the list | `export` |

**The list:** search in the name, indicator or unit, filters for the type (main / supporting), the owner and whether the value is reached, and a table or cards view; main targets first. Columns: the target and its indicator, type, owner, progress («X of Y unit» with a bar and percent), number of works. A click on a row opens the target page. The target form has «Show to the owner party»: only a target switched on shows in the portal tab «Targets» (figures only), once the manager shares the section «Targets».

**The target page:** the progress with its bar, the target's facts (unit, period, owner, note), the «Works of the target» card (work, owner, due date, a late one in red with the word «overdue», status, contribution) and, for a manually measured target, the «Measurements» card (date, value, who recorded it, the latest marked «Latest»).

**Works:** their status is not started / in progress / stalled / done. A **direct** work has a planned quantity (a whole number above zero) and an achieved quantity that is added to the target; an **indirect** one only supports the target. A manually measured target has indirect works only. A work that has an achieved quantity stays direct. The owner of a target or a work comes from the project team.

**Updating the quantity:** a window with the «New achieved quantity» (a whole number, different from the current one) and a note; the target shows the effect as soon as it is saved and the change joins the «Update log» (date, who, from, to, note); a work that was «not started» and now has a quantity above zero becomes «in progress». Every change is written in the project log.

**The target value:** whoever holds `edit` changes it in the edit window and the current progress does not change with it; the edit is recorded with the value before and after (the mandatory reason comes with «Reason for changing agreed values»).

`manage_indicators` (manage indicators) is held in the role's key list but no button of the tab uses it yet; the targets' own keys decide what can be changed.
