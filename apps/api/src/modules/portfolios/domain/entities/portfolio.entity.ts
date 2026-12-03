import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BaseEntity, SoftDeletableEntity } from '../../../../common/domain/base.entity';

/** An organization unit designated as a portfolio: the projects of a nature (empowerment, development…) gathered under one head. */
@Entity('portfolios')
export class Portfolio extends SoftDeletableEntity {
  @Index('UQ_portfolios_org_node', { unique: true, where: 'deleted_at IS NULL' })
  @Column({ name: 'org_node_id', type: 'uuid' })
  orgNodeId: string;

  @ManyToOne('OrgNode', { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'org_node_id', foreignKeyConstraintName: 'FK_portfolios_org_node' })
  orgNode?: unknown;
}

/** A person added as manager (or operations manager) of one portfolio: they take that role's permissions on it and on its projects; their title in the organization does not change. */
@Entity('portfolio_extra_managers')
@Unique('UQ_portfolio_extra_managers', ['portfolioId', 'userId'])
export class PortfolioExtraManager extends BaseEntity {
  @Column({ name: 'portfolio_id', type: 'uuid' })
  portfolioId: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ type: 'varchar', length: 12 })
  role: string;

  @ManyToOne(() => Portfolio, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'portfolio_id', foreignKeyConstraintName: 'FK_portfolio_extra_managers_portfolio' })
  portfolio?: Portfolio;

  @ManyToOne('User', { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id', foreignKeyConstraintName: 'FK_portfolio_extra_managers_user' })
  user?: unknown;
}

export const PORTFOLIO_ENTITIES = [Portfolio, PortfolioExtraManager];
