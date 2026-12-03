import { Injectable } from '@nestjs/common';
import { ExpenseUsagePort } from '../../domain/contracts/expense-usage.port';
import { emptyUsage } from '../../domain/rules/expense-usage';
import type { ExpenseUsage } from '../../domain/types/expense-item.types';

/** The stand-in until the project budgets provide the real port: no node is used by any project yet. */
@Injectable()
export class NoExpenseUsageAdapter extends ExpenseUsagePort {
  usageOf(subtrees: Map<string, string[]>): Promise<Map<string, ExpenseUsage>> {
    return Promise.resolve(new Map([...subtrees.keys()].map((id) => [id, emptyUsage()])));
  }
}
