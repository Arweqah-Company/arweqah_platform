import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { CorePermission, type AddPortfolioManagerInput, type PortfolioDetailsDto, type PortfolioDto, type PortfolioPersonDto } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { PeopleLookupService } from '../../../../core/access/application/people-lookup.service';
import type { AccessContext } from '../../../../core/access/domain/access-context';
import { AUDIT_EVENT, type AuditEvent } from '../../../../core/audit/application/audit.events';
import { OrgDirectoryService } from '../../../org/application/services/org-directory.service';
import { OrgLeadersService } from '../../../org/application/services/org-leaders.service';
import { PortfolioProjectsPort } from '../../domain/contracts/portfolio-projects.port';
import { PortfolioRepository } from '../../domain/contracts/portfolio.repository';
import { PortfolioAlreadyDesignatedError, PortfolioInUseError, PortfolioManagerExistsError, PortfolioPersonUnknownError, PortfolioUnitUnknownError } from '../../domain/errors/portfolio.errors';
import type { PortfolioView } from '../../domain/types/portfolio.types';
import { PORTFOLIO_AUDIT } from '../messages/portfolio.messages';
import { EMPTY_STATS, toDetailsDto, toManagers, toPortfolioDto } from '../transformers/portfolio.transformer';

/** The portfolios: org units designated as portfolios, their heads (from the organization), the people added as managers, and the numbers of their projects. */
@Injectable()
export class PortfoliosService {
  constructor(
    private readonly repo: PortfolioRepository,
    private readonly projects: PortfolioProjectsPort,
    private readonly org: OrgDirectoryService,
    private readonly leaders: OrgLeadersService,
    private readonly people: PeopleLookupService,
    private readonly tx: TransactionRunner,
    private readonly events: EventEmitter2,
  ) {}

  async list(ctx: AccessContext): Promise<PortfolioDto[]> {
    return this.present(ctx, await this.repo.list());
  }

  async details(ctx: AccessContext, id: string): Promise<PortfolioDetailsDto> {
    const [dto] = await this.present(ctx, [await this.require(id)]);
    return toDetailsDto(dto as PortfolioDto, await this.projects.projectsOf(id));
  }

  /** Id and unit name of every portfolio, for the lists that choose one (the project form). */
  async options(): Promise<{ id: string; nameAr: string; nameEn: string }[]> {
    const portfolios = await this.repo.list();
    const units = await this.org.describeNodes(portfolios.map((p) => p.orgNodeId));
    return portfolios.map((p) => ({ id: p.id, nameAr: units.get(p.orgNodeId)?.nameAr ?? '', nameEn: units.get(p.orgNodeId)?.nameEn ?? '' }));
  }

  /** Units that are not portfolios yet, for the «designate» window. */
  async unitChoices(): Promise<{ id: string; pathAr: string; pathEn: string; nameAr: string; nameEn: string }[]> {
    const taken = new Set((await this.repo.list()).map((p) => p.orgNodeId));
    return (await this.org.nodeOptions()).filter((n) => !taken.has(n.id)).map(({ id, pathAr, pathEn, nameAr, nameEn }) => ({ id, pathAr, pathEn, nameAr, nameEn }));
  }

  searchPeople(search?: string): Promise<PortfolioPersonDto[]> {
    return this.people.search(search);
  }

  async designate(ctx: AccessContext, orgNodeId: string, actorId: string): Promise<PortfolioDto> {
    if (!(await this.org.describeNodes([orgNodeId])).has(orgNodeId)) throw new PortfolioUnitUnknownError();
    if (await this.repo.findByNode(orgNodeId)) throw new PortfolioAlreadyDesignatedError();
    const id = await this.tx.run((tx) => this.repo.insert(orgNodeId, tx));
    this.audit(actorId, PORTFOLIO_AUDIT.designated, id, { orgNodeId });
    return (await this.list(ctx)).find((p) => p.id === id) as PortfolioDto;
  }

  /** A portfolio with projects cannot stop being a portfolio. */
  async undesignate(id: string, actorId: string): Promise<void> {
    const portfolio = await this.require(id);
    if ((await this.projects.projectsOf(id)).length > 0) throw new PortfolioInUseError();
    await this.tx.run((tx) => this.repo.softDelete(id, tx));
    this.audit(actorId, PORTFOLIO_AUDIT.undesignated, id, { orgNodeId: portfolio.orgNodeId });
  }

  async addManager(ctx: AccessContext, id: string, input: AddPortfolioManagerInput, actorId: string): Promise<PortfolioDto> {
    await this.require(id);
    if (!(await this.people.describe([input.userId])).has(input.userId)) throw new PortfolioPersonUnknownError();
    if ((await this.repo.managersOf([id])).some((m) => m.userId === input.userId)) throw new PortfolioManagerExistsError();
    await this.tx.run((tx) => this.repo.addManager({ portfolioId: id, userId: input.userId, role: input.role }, tx));
    this.audit(actorId, PORTFOLIO_AUDIT.managerAdded, id, { userId: input.userId, role: input.role });
    return (await this.list(ctx)).find((p) => p.id === id) as PortfolioDto;
  }

  async removeManager(ctx: AccessContext, id: string, userId: string, actorId: string): Promise<PortfolioDto> {
    await this.require(id);
    const removed = await this.tx.run((tx) => this.repo.removeManager(id, userId, tx));
    if (!removed) throw new NotFoundError('Portfolio manager', userId);
    this.audit(actorId, PORTFOLIO_AUDIT.managerRemoved, id, { userId });
    return (await this.list(ctx)).find((p) => p.id === id) as PortfolioDto;
  }

  private async present(ctx: AccessContext, portfolios: PortfolioView[]): Promise<PortfolioDto[]> {
    const ids = portfolios.map((p) => p.id);
    const [units, heads, extras, stats] = await Promise.all([this.org.describeNodes(portfolios.map((p) => p.orgNodeId)), this.leaders.currentByNode(), this.repo.managersOf(ids), this.projects.statsByPortfolio(ids)]);
    const names = await this.people.describe(extras.map((e) => e.userId));
    const showStats = ctx.has(CorePermission.PortfoliosStats);
    return portfolios.map((p) => toPortfolioDto(p, units.get(p.orgNodeId), toManagers(heads.get(p.orgNodeId) ?? [], extras.filter((e) => e.portfolioId === p.id), names), showStats ? stats.get(p.id) : EMPTY_STATS));
  }

  private async require(id: string): Promise<PortfolioView> {
    const portfolio = await this.repo.find(id);
    if (!portfolio) throw new NotFoundError('Portfolio', id);
    return portfolio;
  }

  private audit(actorId: string, action: string, entityId: string, changes: Record<string, unknown>): void {
    const event: AuditEvent = { actorId, action, entityType: 'portfolio', entityId, changes };
    this.events.emit(AUDIT_EVENT, event);
  }
}
