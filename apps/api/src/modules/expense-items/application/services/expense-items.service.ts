import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { CreateExpenseItemInput, ExpenseItemDto, ExpenseLevel, ExpenseStatsDto, UpdateExpenseItemInput } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { AUDIT_EVENT, type AuditEvent } from '../../../../core/audit/application/audit.events';
import { ExpenseItemRepository } from '../../domain/contracts/expense-item.repository';
import { ExpenseUsagePort } from '../../domain/contracts/expense-usage.port';
import { ExpenseNameTakenError, ExpenseNodeHasChildrenError, ExpenseNodeInUseError, ExpenseParentNotAllowedError } from '../../domain/errors/expense-item.errors';
import { buildTree, subtreeIds, type ExpenseTree } from '../../domain/rules/expense-tree';
import { emptyUsage, isUsed } from '../../domain/rules/expense-usage';
import type { ExpenseNode, ExpenseUsage } from '../../domain/types/expense-item.types';
import { EXPENSE_ITEM_AUDIT } from '../messages/expense-item.messages';
import { toExpenseItemDto, toExpenseStatsDto } from '../transformers/expense-item.transformer';

const LEAF_LEVEL = 3;

@Injectable()
export class ExpenseItemsService {
  constructor(
    private readonly repo: ExpenseItemRepository,
    private readonly usage: ExpenseUsagePort,
    private readonly tx: TransactionRunner,
    private readonly events: EventEmitter2,
  ) {}

  /** Every node in tree order with its figures across the projects (zeros until project budgets exist). */
  async list(): Promise<ExpenseItemDto[]> {
    const tree = buildTree(await this.repo.listAll());
    const figures = await this.usage.usageOf(new Map(tree.ordered.map((n) => [n.id, subtreeIds(tree, n.id)])));
    return tree.ordered.map((n) => toExpenseItemDto(n, tree, figures.get(n.id) ?? emptyUsage()));
  }

  async stats(id: string): Promise<ExpenseStatsDto> {
    const tree = buildTree(await this.repo.listAll());
    const node = tree.byId.get(id);
    if (!node) throw new NotFoundError('ExpenseCategory', id);
    return toExpenseStatsDto(node, tree, await this.usageOf(tree, id));
  }

  async create(input: CreateExpenseItemInput, actorId: string): Promise<ExpenseItemDto> {
    const level = await this.levelUnder(input.parentId);
    if (await this.repo.nameTaken(input.parentId, input.name)) throw new ExpenseNameTakenError();
    const id = await this.tx.run((tx) => this.repo.insert({ parentId: input.parentId, level, name: input.name }, tx));
    const created = await this.item(id);
    this.audit(actorId, EXPENSE_ITEM_AUDIT.created, id, { code: created.code, name: input.name, level });
    return created;
  }

  async update(id: string, input: UpdateExpenseItemInput, actorId: string): Promise<ExpenseItemDto> {
    const current = await this.get(id);
    if (await this.repo.nameTaken(current.parentId, input.name, id)) throw new ExpenseNameTakenError();
    await this.tx.run((tx) => this.repo.rename(id, input.name, tx));
    this.audit(actorId, EXPENSE_ITEM_AUDIT.updated, id, { code: current.code, name: input.name, previousName: current.name });
    return this.item(id);
  }

  async remove(id: string, actorId: string): Promise<void> {
    const current = await this.get(id);
    const children = await this.repo.childrenCount(id);
    if (children > 0) throw new ExpenseNodeHasChildrenError(children);
    const used = await this.usageOf(buildTree(await this.repo.listAll()), id);
    if (isUsed(used)) throw new ExpenseNodeInUseError(used.projects, used.budget, used.spent);
    await this.tx.run((tx) => this.repo.softDelete(id, tx));
    this.audit(actorId, EXPENSE_ITEM_AUDIT.deleted, id, { code: current.code, name: current.name });
  }

  /** A stamp has no parent; a group goes under a stamp and an item under a group, never under an item. */
  private async levelUnder(parentId: string | null): Promise<ExpenseLevel> {
    if (parentId === null) return 1;
    const parent = await this.get(parentId);
    if (parent.level >= LEAF_LEVEL) throw new ExpenseParentNotAllowedError();
    return (parent.level + 1) as ExpenseLevel;
  }

  private async usageOf(tree: ExpenseTree, id: string): Promise<ExpenseUsage> {
    const found = await this.usage.usageOf(new Map([[id, subtreeIds(tree, id)]]));
    return found.get(id) ?? emptyUsage();
  }

  private async item(id: string): Promise<ExpenseItemDto> {
    const found = (await this.list()).find((n) => n.id === id);
    if (!found) throw new NotFoundError('ExpenseCategory', id);
    return found;
  }

  private async get(id: string): Promise<ExpenseNode> {
    const found = await this.repo.find(id);
    if (!found) throw new NotFoundError('ExpenseCategory', id);
    return found;
  }

  private audit(actorId: string | null, action: string, entityId: string, changes: Record<string, unknown>): void {
    const event: AuditEvent = { actorId, action, entityType: 'expense_item', entityId, changes };
    this.events.emit(AUDIT_EVENT, event);
  }
}
