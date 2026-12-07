import { Injectable } from '@nestjs/common';
import { changeRequestCode, type RecordDetailDto, type RecordRowDto } from '@arweqah-platform/shared';
import { ProjectChangeRepository } from '../../domain/contracts/project-change.repository';
import { ProjectStakeholderRepository } from '../../domain/contracts/project-stakeholder.repository';
import { ProjectRepository } from '../../domain/contracts/project.repository';
import type { ChangeView } from '../../domain/types/project-change.types';
import type { StakeholderView } from '../../domain/types/project-stakeholder.types';
import type { RecordNameOf } from '../transformers/project-record.transformer';

const day = (d: Date) => d.toISOString().slice(0, 10);

const stakeRow = (s: StakeholderView): RecordRowDto => ({ id: s.id, type: 'stake', title: s.name, owner: null, ownerUserId: null, recordedOn: day(s.createdAt), status: s.access, severity: null, sharedWithOwner: false, openActions: 0 });
const changeRow = (c: ChangeView, manager: { id: string | null; nameOf: RecordNameOf }): RecordRowDto => ({ id: c.id, type: 'chg', title: `${changeRequestCode(c.seq)} · ${c.title}`, owner: manager.nameOf(manager.id), ownerUserId: manager.id, recordedOn: c.requestedOn, status: c.status, severity: null, sharedWithOwner: false, openActions: 0 });

/** The rows of the records page that are not kept in the records table: the people of the owner party (stakeholders) and the change requests of the contract (read only). */
@Injectable()
export class ProjectRecordSourcesService {
  constructor(
    private readonly stakeholders: ProjectStakeholderRepository,
    private readonly changes: ProjectChangeRepository,
    private readonly projects: ProjectRepository,
  ) {}

  async stakeRows(projectId: string): Promise<RecordRowDto[]> {
    return (await this.stakeholders.list(projectId, {})).map(stakeRow);
  }

  async changeRows(projectId: string, nameOf: RecordNameOf): Promise<{ rows: RecordRowDto[]; managerId: string | null }> {
    const [changes, project] = await Promise.all([this.changes.list(projectId), this.projects.find(projectId)]);
    const managerId = project?.managerUserId ?? null;
    return { rows: changes.map((c) => changeRow(c, { id: managerId, nameOf })), managerId };
  }

  /** The detail of a stakeholder or a change request row; null when `id` is neither. */
  async detail(projectId: string, id: string, nameOf: RecordNameOf): Promise<RecordDetailDto | null> {
    const person = await this.stakeholders.find(projectId, id);
    if (person) return { ...stakeRow(person), data: { email: person.email, phone: person.phone } };
    const change = await this.changes.find(projectId, id);
    if (!change) return null;
    const { managerId } = await this.changeRows(projectId, nameOf);
    return { ...changeRow(change, { id: managerId, nameOf }), data: { seq: change.seq, durationImpact: change.durationImpact, description: change.description } };
  }
}
