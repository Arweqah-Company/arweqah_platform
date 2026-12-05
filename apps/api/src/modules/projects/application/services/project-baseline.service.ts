import { Injectable } from '@nestjs/common';
import { projectKeyOf, type BaselineActionInput, type PlanDto } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import { todayInRiyadh } from '../../../../common/domain/riyadh-date';
import { ProjectPlanRepository } from '../../domain/contracts/project-plan.repository';
import { ProjectRepository } from '../../domain/contracts/project.repository';
import { ProjectBaselineReasonError, ProjectBaselineStateError } from '../../domain/errors/project.errors';
import { BASELINE_FLOW } from '../../domain/rules/plan-lock';
import { PROJECT_AUDIT, PROJECT_LOG } from '../messages/project.messages';
import { ProjectAccessService } from './project-access.service';
import { ProjectActivityService } from './project-activity.service';
import { ProjectAuditService } from './project-audit.service';
import { ProjectPlanService } from './project-plan.service';

/** The baseline of the plan: setting it from the current dates, sending it for approval, approving it, and opening it again with a reason. Each needs the plan's `save` key in this project; the dates and structure are locked while it is sent or approved (PLN-10 on the plan save). */
@Injectable()
export class ProjectBaselineService {
  constructor(
    private readonly repo: ProjectPlanRepository,
    private readonly projects: ProjectRepository,
    private readonly access: ProjectAccessService,
    private readonly log: ProjectActivityService,
    private readonly auditor: ProjectAuditService,
    private readonly plans: ProjectPlanService,
    private readonly tx: TransactionRunner,
  ) {}

  /** What goes with a step: the approval day on approve, the reason on reopen; anything else clears both (a new baseline starts a new cycle). */
  private keep(input: BaselineActionInput): { baselineAt: string | null; baselineReason: string | null } {
    return { baselineAt: input.action === 'approve' ? todayInRiyadh() : null, baselineReason: input.action === 'reopen' ? (input.reason ?? null) : null };
  }

  async apply(projectId: string, input: BaselineActionInput, actorId: string): Promise<PlanDto> {
    await this.access.guard(projectId, actorId, projectKeyOf('plan', 'save'));
    const project = await this.projects.find(projectId);
    if (!project) throw new NotFoundError('Project', projectId);
    const flow = BASELINE_FLOW[input.action];
    if (!(flow.from as readonly string[]).includes(project.planBaselineState)) throw new ProjectBaselineStateError(input.action, project.planBaselineState);
    if (input.action === 'reopen' && !input.reason) throw new ProjectBaselineReasonError();
    await this.tx.run(async (tx) => {
      if (input.action === 'set') await this.repo.copyBaseline(projectId, tx);
      await this.projects.setPlanState(projectId, { baselineState: flow.to, ...this.keep(input) }, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.baselineChanged, params: { action: input.action, ...(input.reason ? { reason: input.reason } : {}) } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.baselineChanged, projectId, { action: input.action, state: flow.to });
    return this.plans.present(projectId);
  }
}
