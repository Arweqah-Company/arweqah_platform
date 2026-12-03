import { BusinessRuleError, ConflictError } from '../../../../common/domain/domain-error';

export class ExpenseNameTakenError extends ConflictError {
  override readonly code = 'EXPENSE_NAME_TAKEN';
  constructor() {
    super('This name already exists in the same level under the same parent');
  }
}

/** The numbers travel as `details` so the screen can say how many (the message is translated in the web). */
export class ExpenseNodeHasChildrenError extends BusinessRuleError {
  override readonly code = 'EXPENSE_NODE_HAS_CHILDREN';
  constructor(count: number) {
    super('An expense node with items under it cannot be deleted', { count });
  }
}

export class ExpenseNodeInUseError extends BusinessRuleError {
  override readonly code = 'EXPENSE_NODE_IN_USE';
  constructor(projects: number, budget: number, spent: number) {
    super('An expense node that project budgets or spending use cannot be deleted', { projects, budget, spent });
  }
}

export class ExpenseParentNotAllowedError extends BusinessRuleError {
  override readonly code = 'EXPENSE_PARENT_NOT_ALLOWED';
  constructor() {
    super('Nothing can be added under an item: a group goes under a stamp and an item under a group');
  }
}
