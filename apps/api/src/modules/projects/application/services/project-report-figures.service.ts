import { Injectable } from '@nestjs/common';
import { riskGrade, type ReportFiguresDto, type ReportThresholds } from '@arweqah-platform/shared';
import { todayInRiyadh } from '../../../../common/domain/riyadh-date';
import { ProjectChangeRepository } from '../../domain/contracts/project-change.repository';
import { ProjectRequestRepository } from '../../domain/contracts/project-request.repository';
import { ProjectBudgetRepository } from '../../domain/contracts/project-budget.repository';
import { ProjectContractRepository } from '../../domain/contracts/project-contract.repository';
import { costFigures } from '../../domain/rules/cost-figures';
import { changesExtra, lessonsExtra, paymentsExtra, reportAsks } from '../../domain/rules/report-extras';
import { ProjectPaymentsService } from './project-payments.service';
import { ProjectRecordRepository } from '../../domain/contracts/project-record.repository';
import { reportFigures, type FigureRisk } from '../../domain/rules/report-figures';
import { ProjectPlanService } from './project-plan.service';

/** The live figures of a project's status report: the plan's deliverables (its top rows) and the open risks. */
@Injectable()
export class ProjectReportFiguresService {
  constructor(
    private readonly plan: ProjectPlanService,
    private readonly records: ProjectRecordRepository,
    private readonly requests: ProjectRequestRepository,
    private readonly changes: ProjectChangeRepository,
    private readonly budget: ProjectBudgetRepository,
    private readonly contracts: ProjectContractRepository,
    private readonly payments: ProjectPaymentsService,
  ) {}

  /** The figures as of today. */
  async of(projectId: string, thresholds: ReportThresholds): Promise<ReportFiguresDto> {
    const [plan, stored] = await Promise.all([this.plan.present(projectId), this.records.list(projectId, { types: ['risk'] })]);
    const open = stored.filter((r) => r.status !== 'closed');
    const risks: FigureRisk[] = open.map((r) => ({ id: r.id, title: r.title, severity: r.severity ?? 0, grade: riskGrade(Number(r.data.probability ?? 3), Number(r.data.impact ?? 3)), shared: r.sharedWithOwner }));
    const deliverables = plan.rows.filter((r) => r.parentId === null).map((r) => ({ code: r.wbs, name: r.name, progress: r.progress, start: r.start, end: r.end }));
    const base = reportFigures({ deliverables, risks, today: todayInRiyadh(), thresholds });
    return { ...base, asks: reportAsks(await this.requests.list(projectId)), extras: await this.extras(projectId) };
  }

  /** The data of every optional section that has data; the report shows the ones it switched on, and the owner's copy the ones allowed for it. */
  private async extras(projectId: string): Promise<NonNullable<ReportFiguresDto['extras']>> {
    const [page, changes, lessons, lines, contract] = await Promise.all([
      this.payments.presentForOwner(projectId),
      this.changes.list(projectId),
      this.records.list(projectId, { types: ['lesson'] }),
      this.budget.list(projectId),
      this.contracts.byProjects([projectId]),
    ]);
    const mine = contract.get(projectId);
    const costs = costFigures(lines, mine ? { value: Number(mine.value), vatPercent: Number(mine.vatPercent) } : null);
    return { payments: paymentsExtra(page), changes: changesExtra(changes), lessons: lessonsExtra(lessons), costs: { budget: costs.budget, spent: costs.spent, remaining: costs.remaining, due: costs.due } };
  }
}
