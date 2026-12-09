import type { ItemValueView, ValueEdit } from '../types/project-value-change.types';

const NUMERIC = /^-?\d+\.?\d*$/;

/** Two values are the same when they are the same number (`12` and `12.00`), or the same text (a date). */
export const sameValue = (a: string, b: string): boolean => (NUMERIC.test(a) && NUMERIC.test(b) ? Number(a) === Number(b) : a === b);

/** The edits that really change something. */
export const realEdits = (edits: ValueEdit[]): ValueEdit[] => edits.filter((e) => !sameValue(e.before, e.after));

export const isExecuted = (v: ItemValueView): boolean => v.executedAt !== null;

/** Executed with something other than what was asked: the item counts as partly executed (decision 723). */
export const isPartial = (v: ItemValueView): boolean => isExecuted(v) && v.appliedValue !== null && !sameValue(v.appliedValue, v.newValue);

/** A change request may be cancelled only while none of its items has been executed. */
export const noneExecuted = (items: { values: ItemValueView[] }[]): boolean => items.every((i) => i.values.every((v) => !isExecuted(v)));

/** An item is executed once all its values are. */
export const itemExecuted = (values: ItemValueView[]): boolean => values.length > 0 && values.every(isExecuted);

/** The value of an item a manager's edit fits: the same kind, and the same record unless the item leaves the record open (the contract). */
export const fits = (value: ItemValueView, edit: ValueEdit): boolean => value.kind === edit.kind && (value.recordId === null || value.recordId === edit.recordId);
