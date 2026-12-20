import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { CorePermission, type ProjectDto, type ProjectOptionsDto, type ProjectsQuery, type UpsertProjectInput } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { PeopleLookupService } from '../../../../core/access/application/people-lookup.service';
import { AUDIT_EVENT, type AuditEvent } from '../../../../core/audit/application/audit.events';
import { ClientsService } from '../../../clients/application/services/clients.service';
import { PortfoliosService } from '../../../portfolios/application/services/portfolios.service';
import { ProjectMemberRepository } from '../../domain/contracts/project-member.repository';
import type { AccessContext } from '../../../../core/access/domain/access-context';
import { ProjectContractRepository } from '../../domain/contracts/project-contract.repository';
import { ProjectRepository } from '../../domain/contracts/project.repository';
import { ProjectClientUnknownError, ProjectCodeTakenError, ProjectManagerUnknownError, ProjectPortfolioUnknownError } from '../../domain/errors/project.errors';
import type { ProjectView } from '../../domain/types/project.types';
import type { ValueEdit } from '../../domain/types/project-value-change.types';
import { PROJECT_AUDIT } from '../messages/project.messages';
import { ProjectTeamService } from './project-team.service';
import { ProjectValueChangesService } from './project-value-changes.service';
import { matchesProject, toProjectDto, type ProjectNames } from '../transformers/project.transformer';

const today = () => new Date().toISOString().slice(0, 10);
const person = (p: { nameAr: string; nameEn: string }) => ({ nameAr: p.nameAr, nameEn: p.nameEn });

/** The projects of phase 1: the list with its filters, and add / edit / delete. The interior of a project (phase 2) is not here. */
@Injectable()
export class ProjectsService {
  constructor(
    private readonly repo: ProjectRepository,
    private readonly contracts: ProjectContractRepository,
    private readonly clients: ClientsService,
    private readonly portfolios: PortfoliosService,
    private readonly people: PeopleLookupService,
    private readonly team: ProjectTeamService,
    private readonly members: ProjectMemberRepository,
    private readonly tx: TransactionRunner,
    private readonly events: EventEmitter2,
    private readonly values: ProjectValueChangesService,
  ) {}

  /** Null when the person sees every project (the platform key at the scope «all»); otherwise the ids of the projects they are on the team of. */
  private async visibleIds(ctx: AccessContext): Promise<string[] | null> {
    return ctx.scopeOf(CorePermission.ProjectsView) === 'all' ? null : this.members.projectIdsOf(ctx.userId);
  }

  async list(query: ProjectsQuery, ctx: AccessContext): Promise<ProjectDto[]> {
    const { q, health, ...plain } = query;
    const ids = await this.visibleIds(ctx);
    const rows = await this.repo.list(ids ? { ...plain, ids } : plain);
    const dtos = await this.present(rows);
    return dtos.filter((d) => matchesProject(d, q) && (!health || d.health === health));
  }

  /** One project for its page (the hero and the details); unknown or deleted = 404. */
  async details(id: string, ctx: AccessContext): Promise<ProjectDto> {
    const ids = await this.visibleIds(ctx);
    if (ids && !ids.includes(id)) throw new NotFoundError('Project', id);
    return this.get(id);
  }

  async options(ctx: AccessContext): Promise<ProjectOptionsDto> {
    const visible = await this.visibleIds(ctx);
    const [allClients, allPortfolios, rows] = await Promise.all([this.clients.options(), this.portfolios.options(), this.repo.list(visible ? { ids: visible } : {})]);
    const clients = visible ? allClients.filter((c) => rows.some((r) => r.clientId === c.id)) : allClients;
    const portfolios = visible ? allPortfolios.filter((p) => rows.some((r) => r.portfolioId === p.id)) : allPortfolios;
    const ids = [...new Set(rows.flatMap((r) => (r.managerUserId ? [r.managerUserId] : [])))];
    const managers = [...(await this.people.describe(ids)).values()].map((p) => ({ userId: p.id, nameAr: p.nameAr, nameEn: p.nameEn }));
    return { clients, portfolios, managers };
  }

  searchPeople(search?: string, limit?: number) {
    return this.people.search(search, limit);
  }

  async create(input: UpsertProjectInput, actorId: string): Promise<ProjectDto> {
    await this.assertValid(input);
    const { contract, removePreviousManager, reason, ...data } = input;
    void removePreviousManager;
    void reason;
    const id = await this.tx.run(async (tx) => {
      const created = await this.repo.insert(data, tx);
      if (contract) await this.contracts.save(created, contract, tx);
      await this.team.ensureManager(created, data.managerUserId, data.startDate ?? today(), tx);
      return created;
    });
    this.audit(actorId, PROJECT_AUDIT.created, id, { name: input.name });
    return this.get(id);
  }

  async update(id: string, input: UpsertProjectInput, actorId: string): Promise<ProjectDto> {
    await this.require(id);
    await this.assertValid(input, id);
    const { contract, removePreviousManager, reason, ...data } = input;
    void removePreviousManager;
    const before = await this.require(id);
    const previous = before.managerUserId;
    await this.tx.run(async (tx) => {
      await this.values.record({ projectId: id, actorId }, await this.agreedEdits(before, { contract, endDate: data.endDate }), reason, tx);
      await this.repo.update(id, data, tx);
      if (contract) await this.contracts.save(id, contract, tx);
      if (input.removePreviousManager && previous && previous !== data.managerUserId) await this.team.removeMember(id, previous, tx);
      await this.team.ensureManager(id, data.managerUserId, today(), tx);
    });
    this.audit(actorId, PROJECT_AUDIT.updated, id, { name: input.name });
    return this.get(id);
  }

  async remove(id: string, actorId: string): Promise<void> {
    await this.require(id);
    await this.tx.run((tx) => this.repo.softDelete(id, tx));
    this.audit(actorId, PROJECT_AUDIT.deleted, id, {});
  }

  private async assertValid(input: UpsertProjectInput, exceptId?: string): Promise<void> {
    if (input.zohoCode && (await this.repo.codeTaken(input.zohoCode, exceptId))) throw new ProjectCodeTakenError();
    if (input.clientId && !(await this.clients.options()).some((c) => c.id === input.clientId)) throw new ProjectClientUnknownError();
    if (input.portfolioId && !(await this.portfolios.options()).some((p) => p.id === input.portfolioId)) throw new ProjectPortfolioUnknownError();
    if (input.managerUserId && !(await this.people.describe([input.managerUserId])).has(input.managerUserId)) throw new ProjectManagerUnknownError();
  }

  /** The agreed values this edit changes (FR-275): the contract value of an existing contract and the end date once it was set; they need a reason. */
  private async agreedEdits(before: ProjectView, next: { contract: UpsertProjectInput['contract']; endDate: string | null }): Promise<ValueEdit[]> {
    const edits: ValueEdit[] = [];
    const existing = next.contract ? (await this.contracts.byProjects([before.id])).get(before.id) : undefined;
    if (existing && next.contract) edits.push({ kind: 'contract_value', recordId: null, recordName: null, before: String(existing.value), after: String(next.contract.value) });
    if (before.endDate) edits.push({ kind: 'contract_end', recordId: null, recordName: null, before: before.endDate, after: next.endDate ?? '' });
    return edits;
  }

  private async get(id: string): Promise<ProjectDto> {
    const [dto] = await this.present([await this.require(id)]);
    return dto as ProjectDto;
  }

  private async require(id: string): Promise<ProjectView> {
    const project = await this.repo.find(id);
    if (!project) throw new NotFoundError('Project', id);
    return project;
  }

  private async present(rows: ProjectView[]): Promise<ProjectDto[]> {
    const [clients, portfolios, managers, contracts] = await Promise.all([this.clients.options(), this.portfolios.options(), this.people.describe(rows.flatMap((r) => (r.managerUserId ? [r.managerUserId] : []))), this.contracts.byProjects(rows.map((r) => r.id))]);
    const names: ProjectNames = { contracts, clients: new Map(clients.map((c) => [c.id, c.name])), portfolios: new Map(portfolios.map((p) => [p.id, person(p)])), managers: new Map([...managers].map(([id, p]) => [id, person(p)])) };
    return rows.map((r) => toProjectDto(r, names));
  }

  private audit(actorId: string, action: string, entityId: string, changes: Record<string, unknown>): void {
    const event: AuditEvent = { actorId, action, entityType: 'project', entityId, changes };
    this.events.emit(AUDIT_EVENT, event);
  }
}
