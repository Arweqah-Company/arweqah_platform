import { Injectable } from '@nestjs/common';
import { ProjectContractRepository } from '../../domain/contracts/project-contract.repository';
import { ProjectFileRepository } from '../../domain/contracts/project-file.repository';
import { ProjectDocumentsService } from '../../../project-documents/application/services/project-documents.service';
import { ProjectMemberRepository } from '../../domain/contracts/project-member.repository';
import { ProjectStageEvidencePort } from '../../domain/contracts/project-stage-evidence.port';
import type { StageEvidence } from '../../domain/types/project-stage.types';

/** The conditions of the base lists, from what exists today: the contract, the team, the files and the required folders. The plan, budget, payments and reports are built in later releases and answer «no» until then; «no unsettled spending item» holds while no spending exists. */
@Injectable()
export class ProjectStageEvidenceAdapter extends ProjectStageEvidencePort {
  constructor(
    private readonly contracts: ProjectContractRepository,
    private readonly members: ProjectMemberRepository,
    private readonly files: ProjectFileRepository,
    private readonly documents: ProjectDocumentsService,
  ) {
    super();
  }

  async of(projectId: string): Promise<StageEvidence> {
    const [contract, team, withFiles, documents, overrides] = await Promise.all([this.contracts.byProjects([projectId]), this.members.list(projectId), this.files.codesWithEntries(projectId), this.documents.list(), this.files.requiredOverrides(projectId)]);
    const conditions = new Set<string>(['costs']);
    if (contract.has(projectId)) conditions.add('contract');
    if (team.length > 0) conditions.add('team');
    if (documents.filter((d) => overrides.get(d.code) ?? d.required).every((d) => withFiles.has(d.code))) conditions.add('folders');
    return { documents: withFiles, conditions };
  }
}
