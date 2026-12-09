import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import type { PortfolioManagerRole } from '@arweqah-platform/shared';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { managerOf } from '../../../../common/infrastructure/typeorm-transaction-runner';
import { PortfolioRepository } from '../../domain/contracts/portfolio.repository';
import { Portfolio, PortfolioExtraManager } from '../../domain/entities/portfolio.entity';
import type { ExtraManagerView, PortfolioView } from '../../domain/types/portfolio.types';

const toView = (p: Portfolio): PortfolioView => ({ id: p.id, orgNodeId: p.orgNodeId });

@Injectable()
export class TypeOrmPortfolioRepository extends PortfolioRepository {
  constructor(
    @InjectRepository(Portfolio) private readonly portfolios: Repository<Portfolio>,
    @InjectRepository(PortfolioExtraManager) private readonly managers: Repository<PortfolioExtraManager>,
  ) {
    super();
  }

  async list(): Promise<PortfolioView[]> {
    return (await this.portfolios.find({ order: { createdAt: 'ASC' } })).map(toView);
  }

  async find(id: string): Promise<PortfolioView | null> {
    const row = await this.portfolios.findOneBy({ id });
    return row ? toView(row) : null;
  }

  async findByNode(orgNodeId: string): Promise<PortfolioView | null> {
    const row = await this.portfolios.findOneBy({ orgNodeId });
    return row ? toView(row) : null;
  }

  async insert(orgNodeId: string, tx: TransactionContext): Promise<string> {
    const saved = await managerOf(tx, this.portfolios.manager).save(Object.assign(new Portfolio(), { orgNodeId }));
    return saved.id;
  }

  async softDelete(id: string, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.portfolios.manager).softDelete(Portfolio, id);
  }

  async managersOf(portfolioIds: string[]): Promise<ExtraManagerView[]> {
    if (portfolioIds.length === 0) return [];
    const rows = await this.managers.find({ where: { portfolioId: In(portfolioIds) }, order: { createdAt: 'ASC' } });
    return rows.map((r) => ({ portfolioId: r.portfolioId, userId: r.userId, role: r.role as PortfolioManagerRole }));
  }

  async addManager(data: ExtraManagerView, tx: TransactionContext): Promise<void> {
    await managerOf(tx, this.managers.manager).save(Object.assign(new PortfolioExtraManager(), data));
  }

  async removeManager(portfolioId: string, userId: string, tx: TransactionContext): Promise<boolean> {
    const result = await managerOf(tx, this.managers.manager).delete(PortfolioExtraManager, { portfolioId, userId });
    return (result.affected ?? 0) > 0;
  }
}
