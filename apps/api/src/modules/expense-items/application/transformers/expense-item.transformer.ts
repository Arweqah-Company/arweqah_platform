import type { ExpenseItemDto, ExpenseStatsDto } from '@arweqah-platform/shared';
import { pathOf, type ExpenseTree } from '../../domain/rules/expense-tree';
import type { ExpenseNode, ExpenseUsage } from '../../domain/types/expense-item.types';

export function toExpenseItemDto(node: ExpenseNode, tree: ExpenseTree, usage: ExpenseUsage): ExpenseItemDto {
  const childrenCount = tree.children.get(node.id)?.length ?? 0;
  return {
    id: node.id,
    parentId: node.parentId,
    level: node.level,
    name: node.name,
    code: node.code,
    path: pathOf(tree, node),
    childrenCount,
    selectable: node.level >= 2 && childrenCount === 0,
    projects: usage.projects,
    budget: usage.budget,
    spent: usage.spent,
    byStage: usage.byStage,
  };
}

export function toExpenseStatsDto(node: ExpenseNode, tree: ExpenseTree, usage: ExpenseUsage): ExpenseStatsDto {
  return { id: node.id, name: node.name, path: pathOf(tree, node), projects: usage.projects, budget: usage.budget, spent: usage.spent, remaining: usage.budget - usage.spent, byStage: usage.byStage, lines: usage.lines };
}
