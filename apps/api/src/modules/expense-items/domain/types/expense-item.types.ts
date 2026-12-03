import type { ExpenseLevel, ExpenseLineDto, ExpenseStageFigure } from '@arweqah-platform/shared';

export interface ExpenseNode {
  id: string;
  parentId: string | null;
  level: ExpenseLevel;
  name: string;
  code: string;
  seq: number;
}

export interface ExpenseNodeWrite {
  parentId: string | null;
  level: ExpenseLevel;
  name: string;
}

/** The figures of one node and everything under it, as the projects module will report them. */
export interface ExpenseUsage {
  projects: number;
  budget: number;
  spent: number;
  byStage: ExpenseStageFigure[];
  lines: ExpenseLineDto[];
}

/** The catalog as it is seeded: a stamp with its groups, each group with its items (a group with none is picked itself). */
export interface ExpenseSeedStamp {
  name: string;
  groups: { name: string; items: string[] }[];
}
