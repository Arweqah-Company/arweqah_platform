import { Injectable } from '@nestjs/common';
import { projectKeyOf, type DetailedReportDto, type DetailReportType } from '@arweqah-platform/shared';
import { todayInRiyadh } from '../../../../common/domain/riyadh-date';
import { ProjectRecordRepository } from '../../domain/contracts/project-record.repository';
import { costsDetail, paymentsDetail, risksDetail, statusDetail } from '../transformers/detail-report.transformer';
import { ProjectAccessService } from './project-access.service';
import { ProjectCostsService } from './project-costs.service';
import { ProjectPaymentsService } from './project-payments.service';
import { ProjectPlanService } from './project-plan.service';

const VIEW = projectKeyOf('reports', 'view');

/** The «detailed reports» of the reports tab: live tables of the plan, the risks, the payments and the costs. The payments and costs also ask for the key of their own page, so a report never shows what that page would hide. */
@Injectable()
export class ProjectDetailReportsService {
  constructor(
    private readonly access: ProjectAccessService,
    private readonly plan: ProjectPlanService,
    private readonly records: ProjectRecordRepository,
    private readonly payments: ProjectPaymentsService,
    private readonly costs: ProjectCostsService,
  ) {}

  async build(projectId: string, type: DetailReportType, actorId: string): Promise<DetailedReportDto> {
    await this.access.guard(projectId, actorId, VIEW);
    if (type === 'payments') return paymentsDetail((await this.payments.page(projectId, actorId)).payments);
    if (type === 'costs') return costsDetail((await this.costs.get(projectId, actorId)).lines);
    if (type === 'risks') return risksDetail(await this.records.list(projectId, { types: ['risk'] }));
    const plan = await this.plan.present(projectId);
    return statusDetail(plan.rows.filter((r) => r.parentId === null).map((r) => ({ code: r.wbs, name: r.name, progress: r.progress, start: r.start, end: r.end })), todayInRiyadh());
  }
}
