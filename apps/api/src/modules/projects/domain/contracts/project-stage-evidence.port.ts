import type { StageEvidence } from '../types/project-stage.types';

/** What a project already has, to tell which stage items are met: the document types with files and the conditions that hold (the parts not built yet answer «no»). */
export abstract class ProjectStageEvidencePort {
  abstract of(projectId: string): Promise<StageEvidence>;
}
