import { Injectable } from '@nestjs/common';
import { ProjectBudgetRepository } from '../../domain/contracts/project-budget.repository';
import { ProjectContractRepository } from '../../domain/contracts/project-contract.repository';
import { ProjectFileRepository } from '../../domain/contracts/project-file.repository';
import { ProjectDocumentsService } from '../../../project-documents/application/services/project-documents.service';
import { ProjectPaymentRepository } from '../../domain/contracts/project-payment.repository';
import { ProjectPlanRepository } from '../../domain/contracts/project-plan.repository';
import { ProjectReportRepository } from '../../domain/contracts/project-report.repository';
import { ProjectMemberRepository } from '../../domain/contracts/project-member.repository';
import { ProjectStageEvidencePort } from '../../domain/contracts/project-stage-evidence.port';
import type { StageEvidence } from '../../domain/types/project-stage.types';

/** The conditions of the base lists, from what the project has: the contract, the team, the files and the required folders, the plan (a deliverable is a row of the second level), the budget lines, the payments plan and an issued status report. «No unsettled spending item» holds while no spending exists. */
@Injectable()
export class ProjectStageEvidenceAdapter extends ProjectStageEvidencePort {
  constructor(
    private readonly contracts: ProjectContractRepository,
    private readonly members: ProjectMemberRepository,
    private readonly files: ProjectFileRepository,
    private readonly documents: ProjectDocumentsService,
    private readonly plan: ProjectPlanRepository,
    private readonly budget: ProjectBudgetRepository,
    private readonly payments: ProjectPaymentRepository,
    private readonly reports: ProjectReportRepository,
  ) {
    super();
  }

  async of(projectId: string): Promise<StageEvidence> {
    const [contract, team, withFiles, documents, overrides] = await Promise.all([this.contracts.byProjects([projectId]), this.members.list(projectId), this.files.codesWithEntries(projectId), this.documents.list(), this.files.requiredOverrides(projectId)]);
    const conditions = new Set<string>(['costs', ...(await this.planConditions(projectId))]);
    if (contract.has(projectId)) conditions.add('contract');
    if (team.length > 0) conditions.add('team');
    if (documents.filter((d) => overrides.get(d.code) ?? d.required).every((d) => withFiles.has(d.code))) conditions.add('folders');
    return { documents: withFiles, conditions };
  }

  /** The conditions that come from the plan, the budget, the payments plan and the reports. */
  private async planConditions(projectId: string): Promise<string[]> {
    const [items, lines, pays, reports] = await Promise.all([this.plan.list(projectId), this.budget.list(projectId), this.payments.list(projectId), this.reports.list(projectId)]);
    const held: [string, boolean][] = [['plan', items.some((i) => i.level === 1)], ['budget', lines.length > 0], ['pays', pays.length > 0], ['report', reports.some((r) => r.issuedAt !== null)]];
    return held.filter(([, yes]) => yes).map(([key]) => key);
  }
}
