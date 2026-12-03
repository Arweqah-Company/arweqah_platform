import { Injectable } from '@nestjs/common';
import { ProjectContractRepository } from '../../domain/contracts/project-contract.repository';
import { ProjectMemberRepository } from '../../domain/contracts/project-member.repository';
import { ProjectStageEvidencePort } from '../../domain/contracts/project-stage-evidence.port';
import type { StageEvidence } from '../../domain/types/project-stage.types';

/** The conditions of the base lists, from what exists today: the contract and the team. The plan, budget, payments and reports are built in later releases and answer «no» until then; «no unsettled spending item» holds while no spending exists. */
@Injectable()
export class ProjectStageEvidenceAdapter extends ProjectStageEvidencePort {
  constructor(private readonly contracts: ProjectContractRepository, private readonly members: ProjectMemberRepository) {
    super();
  }

  async of(projectId: string): Promise<StageEvidence> {
    const [contract, team] = await Promise.all([this.contracts.byProjects([projectId]), this.members.list(projectId)]);
    const conditions = new Set<string>(['costs']);
    if (contract.has(projectId)) conditions.add('contract');
    if (team.length > 0) conditions.add('team');
    return { documents: new Set<string>(), conditions };
  }
}
