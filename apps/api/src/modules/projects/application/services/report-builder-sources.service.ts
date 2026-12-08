import { Injectable } from '@nestjs/common';
import type { ReportSource } from '@arweqah-platform/shared';
import { PeopleLookupService } from '../../../../core/access/application/people-lookup.service';
import { ProjectRecordRepository } from '../../domain/contracts/project-record.repository';
import type { ReportRow } from '../../domain/rules/report-builder';
import type { RecordType } from '@arweqah-platform/shared';
import { costRows, decisionRows, lessonRows, paymentRows, planRows, requestRows, riskRows } from '../transformers/report-source-rows.transformer';
import { personNamesOf } from './project-person-names';
import { ProjectCostsService } from './project-costs.service';
import { ProjectPaymentsService } from './project-payments.service';
import { ProjectPlanService } from './project-plan.service';
import { ProjectRequestsService } from './project-requests.service';

const RECORD_TYPE: Partial<Record<ReportSource, RecordType>> = { risks: 'risk', decisions: 'dec', lessons: 'lesson' };

/** The rows of each source a custom report can read, taken from the services that own the data (the payments, costs and requests services check their own page key too). The caller's key for the source is checked by the builder before this runs. */
@Injectable()
export class ReportBuilderSourcesService {
  constructor(
    private readonly plan: ProjectPlanService,
    private readonly records: ProjectRecordRepository,
    private readonly payments: ProjectPaymentsService,
    private readonly costs: ProjectCostsService,
    private readonly requests: ProjectRequestsService,
    private readonly people: PeopleLookupService,
  ) {}

  async rowsOf(projectId: string, source: ReportSource, actorId: string): Promise<ReportRow[]> {
    if (source === 'plan') return planRows((await this.plan.present(projectId)).rows);
    if (source === 'payments') return paymentRows((await this.payments.page(projectId, actorId)).payments);
    if (source === 'costs') return costRows((await this.costs.get(projectId, actorId)).lines);
    if (source === 'requests') return requestRows(await this.requests.list(projectId, actorId));
    return this.recordRows(projectId, source);
  }

  private async recordRows(projectId: string, source: ReportSource): Promise<ReportRow[]> {
    const type = RECORD_TYPE[source] as RecordType;
    const records = await this.records.list(projectId, { types: [type] });
    const nameOf = await personNamesOf(this.people, records.map((r) => r.ownerUserId));
    return source === 'risks' ? riskRows(records, nameOf) : source === 'decisions' ? decisionRows(records, nameOf) : lessonRows(records, nameOf);
  }
}
