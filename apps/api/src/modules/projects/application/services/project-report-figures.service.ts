import { Injectable } from '@nestjs/common';
import { riskGrade, type ReportFiguresDto, type ReportThresholds } from '@arweqah-platform/shared';
import { todayInRiyadh } from '../../../../common/domain/riyadh-date';
import { ProjectRecordRepository } from '../../domain/contracts/project-record.repository';
import { reportFigures, type FigureRisk } from '../../domain/rules/report-figures';
import { ProjectPlanService } from './project-plan.service';

/** The live figures of a project's status report: the plan's deliverables (its top rows) and the open risks. */
@Injectable()
export class ProjectReportFiguresService {
  constructor(
    private readonly plan: ProjectPlanService,
    private readonly records: ProjectRecordRepository,
  ) {}

  /** The figures as of today, and the ids of the risks the team shared with the owner party. */
  async of(projectId: string, thresholds: ReportThresholds): Promise<{ figures: ReportFiguresDto; sharedRiskIds: Set<string> }> {
    const [plan, stored] = await Promise.all([this.plan.present(projectId), this.records.list(projectId, { types: ['risk'] })]);
    const open = stored.filter((r) => r.status !== 'closed');
    const risks: FigureRisk[] = open.map((r) => ({ id: r.id, title: r.title, severity: r.severity ?? 0, grade: riskGrade(Number(r.data.probability ?? 3), Number(r.data.impact ?? 3)) }));
    const deliverables = plan.rows.filter((r) => r.parentId === null).map((r) => ({ code: r.wbs, name: r.name, progress: r.progress, start: r.start, end: r.end }));
    return { figures: reportFigures({ deliverables, risks, today: todayInRiyadh(), thresholds }), sharedRiskIds: new Set(open.filter((r) => r.sharedWithOwner).map((r) => r.id)) };
  }
}
