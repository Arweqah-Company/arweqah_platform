/** Audit action names of the expense catalog. Services use these constants, never inline strings. */
export const EXPENSE_ITEM_AUDIT = {
  created: 'expense_item.created',
  updated: 'expense_item.updated',
  deleted: 'expense_item.deleted',
} as const;
