## The plan

The «Plan» tab is a tree of four levels (stage › deliverable › general activity › detailed activity; or three, by «Last level of the plan» in the project settings). Numbering is 1, 1.1, 1.1.1, and a parent's dates and progress are worked out from its children (progress weighted by days). Only an **item with nothing under it** takes dates, progress, a person in charge, a milestone mark and dependencies. `projects.plan.view` opens the tab; each button has its key in your role in the team.

| What | What you see | Key |
|---|---|---|
| Figures | Plan progress, activities (done / late), critical path, nearest milestone, plan end against the project end | `plan.view` |
| View | Table, table and Gantt, Gantt; the scale day / week / month / quarter; «Today»; expand / collapse all | `plan.view`, and `plan.view_gantt` for the Gantt |
| Analysis | Critical path (activities with no float), baseline (grey bars), colour by (status / person / stage), highlight, show until | `plan.view_gantt` |
| Plan columns | Choose the columns, including baseline deviation, actual dates, «Not earlier than» and «Binding date» | `plan.columns` |
| Update progress | The percentage box in the table is saved at once | `plan.edit_progress` |
| Edit the plan | A working copy nobody else sees: type in cells, drag rows, insert, duplicate, indent, outdent, move, delete, a bulk bar, undo and redo (Ctrl+Z / Ctrl+Y), save as a draft (Ctrl+S), then «Save the plan» | `plan.edit_plan`, `plan.save_draft`, `plan.save` |
| Dependencies | The window «Dependencies: <activity>»: the predecessor, the type (finish to start FS, start to start SS, finish to finish FF, start to finish SF) and the lag in days; or type them in the cell, like `3FS+2`. A «Conflict» badge shows when the dates break one | `plan.edit_dependencies` |
| Dates and scheduling | The date method (manual, or automatic from the durations), calculate now, fit to the project end, data date, schedule by dependencies (moves only what breaks one), link selected, unlink | `plan.edit_plan`, `plan.schedule_deps` |
| Baseline | The «Data and baseline» tab: set the baseline (copies the current dates), send for approval, approve, and open a re-approval cycle with a written reason. **After it is sent or approved the dates and the structure are locked** (error code PLN-10); progress and actual dates can still change | `plan.save` |
| Calendar | In edit mode, «Calendar»: switch weekdays on and off (at least one stays on) and add holidays with a name (a holiday on a day off or twice is refused). Durations, lags and float follow it at once; it cannot change while the baseline is sent or approved (PLN-10) | `plan.edit_plan`, `plan.save` |
| Project start | In edit mode, «Project start»: the day every activity with no predecessor starts from. It must be a working day (PLN-20) and not after the first actual start (PLN-23); it is kept with the plan and becomes the project's start date | `plan.edit_plan`, `plan.save` |
| Plan bands | Under the figures: a red alert when an activity cannot meet its binding date (with a button to go to it), the status band (plan end, critical activities, project start), and the baseline band (state, approval day, the reason when reopened) | `plan.view` |
| Note | A free note (up to 300 characters) on any row, typed in edit mode, shown in the «Note» column | `plan.edit_plan` |
| Import and export | Export a CSV for Excel, MS Project or an empty template; import a CSV or XML: an item is matched by its path, so it is updated and never duplicated, and it opens for editing as a working copy | `plan.import`, `plan.export` |

**Rules:** a dependency goes on an item with nothing under it, and may not point at itself, repeat, or go in a circle. Numbering in the table (`#`) is the row number of the whole plan; a predecessor is typed by it (`3`, `3FS+2`), and the code `1.1.1` is the optional «Code» column. Durations, lags and float count **working days** (Sunday to Thursday unless the calendar says otherwise, holidays excluded); a typed date on a day off is refused (PLN-20). Publishing a plan with a conflict is allowed, with the badge.

#### Dragging on the time chart (edit mode)
With `plan.edit`, in «table and Gantt» or «Gantt» while editing: drag a bar to move it (its length in working days stays), drag its left or right edge to change the start or the end, and drag from the round handle at either end of a bar onto another bar to link them (end→start is finish-to-start; the end you drop on decides the type). The dates in the table follow at once and **Undo** brings them back in one step. Parents, finished or started activities, and everything while the baseline is sent or approved refuse with a short message. In automatic dates a move sets «not earlier than» and is refused if the links need a later start. **Import** offers a downloadable template before you upload your plan.

#### Editing like a sheet (edit mode)
The bar under the table says how many changes are unsaved. Right-click a row for add under, add after, move and delete (each only if your role holds its key). Drag the grip on a column header to resize it (double-click gives the width back); in «table and Gantt» drag the bar between them. Copy cells from Excel or Sheets and paste into a cell: the cells fill to the right and downward; any cell that cannot be taken (a person not on the team, a date that is not a working day, a parent's dates) is refused with its reason and the rest are kept. The project header's progress, planned share and status come from the plan.

#### Colours and blocks of cells
With `plan.edit_plan`, colour rows from the bar over the table (ticked rows) or from a row's right-click menu; each colour may be renamed («Name the colours…», up to 24 characters, saved with the plan). The chart's «Plan colours» option paints each bar by its row's colour (a row with none shows its status) and the key under the chart names the colours in use. Select a block of cells by clicking one and Shift + clicking another, by dragging, or by clicking a column header or a row number; Ctrl + C copies it, a paste fills it (one value fills the whole block), Delete clears it and Ctrl + D fills the first row down. Cells that cannot take the value are refused with their reason and the rest are kept.

Two more plan keys: `plan.mark_milestone` marks the selected rows as milestones from the bulk bar in edit mode, and `plan.undo_redo` allows undo and redo in edit mode.
