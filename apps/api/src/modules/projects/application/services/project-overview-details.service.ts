import { Injectable } from '@nestjs/common';
import { projectKeyOf, type OverviewDeliverableDto, type OverviewDetailsDto, type OverviewFinanceDto, type ProjectAboutInput } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { ProjectRepository } from '../../domain/contracts/project.repository';
import { monthsBetween } from '../../domain/rules/contract-figures';
import { isDeliverableRow } from '../../domain/rules/overview-items';
import { PROJECT_AUDIT, PROJECT_LOG } from '../messages/project.messages';
import { financeOf } from '../transformers/project-overview.transformer';
import { ProjectAccessService } from './project-access.service';
import { ProjectActivityService } from './project-activity.service';
import { ProjectAuditService } from './project-audit.service';
import { ProjectContractService } from './project-contract.service';
import { ProjectCostsService } from './project-costs.service';
import { whenAllowed } from './when-allowed';
import { ProjectPaymentsService } from './project-payments.service';
import { ProjectPlanService } from './project-plan.service';
import { ProjectStakeholdersService } from './project-stakeholders.service';
import { ProjectTeamService } from './project-team.service';

const KEY = { details: projectKeyOf('overview', 'view_details'), finance: projectKeyOf('overview', 'view_finance'), edit: projectKeyOf('overview', 'edit_summary') };

/** The «About the project and its details» tab: the free text, the money line, the main deliverables, the team and the owner party's people, each read with its own page's key. */
@Injectable()
export class ProjectOverviewDetailsService {
  constructor(
    private readonly projects: ProjectRepository,
    private readonly access: ProjectAccessService,
    private readonly contract: ProjectContractService,
    private readonly payments: ProjectPaymentsService,
    private readonly costs: ProjectCostsService,
    private readonly plan: ProjectPlanService,
    private readonly team: ProjectTeamService,
    private readonly stakeholders: ProjectStakeholdersService,
    private readonly log: ProjectActivityService,
    private readonly tx: TransactionRunner,
    private readonly auditor: ProjectAuditService,
  ) {}

  async details(projectId: string, actorId: string): Promise<OverviewDetailsDto> {
    await this.access.guard(projectId, actorId, KEY.details);
    const project = await this.projects.find(projectId);
    if (!project) throw new NotFoundError('Project', projectId);
    const keys = (await this.access.of(actorId, projectId)).keys;
    const [finance, deliverables, team, stakeholders] = await Promise.all([
      keys.includes(KEY.finance) ? this.finance(projectId, actorId) : undefined,
      whenAllowed(() => this.deliverables(projectId, actorId), undefined),
      whenAllowed(async () => (await this.team.team(projectId, actorId)).members.map((m) => ({ userId: m.userId, nameAr: m.nameAr, nameEn: m.nameEn, roleName: m.roleName })), undefined),
      whenAllowed(async () => (await this.stakeholders.list(projectId, {}, actorId)).map((s) => ({ id: s.id, name: s.name, email: s.email })), undefined),
    ]);
    return { months: monthsBetween(project.startDate, project.endDate), about: project.about, ...(finance ? { finance } : {}), ...(deliverables ? { deliverables } : {}), ...(team ? { team } : {}), ...(stakeholders ? { stakeholders } : {}) };
  }

  /** Saves the free text (empty clears it). The key `edit_summary` is the only one asked. */
  async saveAbout(projectId: string, input: ProjectAboutInput, actorId: string): Promise<void> {
    await this.access.guard(projectId, actorId, KEY.edit);
    if (!(await this.projects.find(projectId))) throw new NotFoundError('Project', projectId);
    await this.tx.run(async (tx) => {
      await this.projects.setAbout(projectId, input.about || null, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.aboutChanged, params: {} }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.aboutChanged, projectId, { length: input.about.length });
  }

  private async deliverables(projectId: string, actorId: string): Promise<OverviewDeliverableDto[]> {
    const plan = await this.plan.plan(projectId, actorId);
    return plan.rows.filter(isDeliverableRow).map((r) => ({ id: r.id, wbs: r.wbs, name: r.name, progress: r.progress, start: r.start, end: r.end }));
  }

  /** The money line. Needs the contract page's key (else the line is left out); the amounts are null without the amounts key, the budget without the costs key. */
  private async finance(projectId: string, actorId: string): Promise<OverviewFinanceDto | undefined> {
    const page = await whenAllowed(() => this.contract.page(projectId, actorId), null);
    if (!page) return undefined;
    const [costs, pays] = await Promise.all([whenAllowed(() => this.costs.get(projectId, actorId), null), whenAllowed(() => this.payments.page(projectId, actorId), null)]);
    return financeOf(page, { costs, payments: pays });
  }
}
