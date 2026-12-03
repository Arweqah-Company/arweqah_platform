import type { ProjectStageDto, ProjectStageItemDto, StageItemState } from '@arweqah-platform/shared';
import type { StageEvidence, StageItemRef } from '../types/project-stage.types';

/** An item is met when what it links to exists: no link is always met, a document type needs a file, a condition needs to hold. */
export function isMet(item: Pick<StageItemRef, 'linkKind' | 'linkRef'>, evidence: StageEvidence): boolean {
  if (item.linkKind === 'document') return !!item.linkRef && evidence.documents.has(item.linkRef);
  if (item.linkKind === 'condition') return !!item.linkRef && evidence.conditions.has(item.linkRef);
  return true;
}

/** skipped wins; done = ticked and still met (a deleted file puts it back); locked = not met yet; otherwise waiting. */
export function stateOf(item: StageItemRef, ticked: boolean, skipped: boolean, evidence: StageEvidence): StageItemState {
  if (skipped) return 'skipped';
  const met = isMet(item, evidence);
  if (ticked && met) return 'done';
  return met ? 'todo' : 'locked';
}

interface Marks {
  ticked: ReadonlySet<string>;
  skips: ReadonlyMap<string, string | null>;
  evidence: StageEvidence;
}

export function toItemDto(item: StageItemRef, marks: Marks): ProjectStageItemDto {
  const skipped = marks.skips.has(item.id);
  return { id: item.id, name: item.name, extra: item.extra, linkKind: item.linkKind, linkRef: item.linkRef, documentName: item.documentName, state: stateOf(item, marks.ticked.has(item.id), skipped, marks.evidence), skipReason: marks.skips.get(item.id) ?? null };
}

/** The five stages with their items and counts. */
export function buildStages(items: StageItemRef[], marks: Marks): ProjectStageDto[] {
  return [0, 1, 2, 3, 4].map((stage) => {
    const list = items.filter((i) => i.stage === stage).map((i) => toItemDto(i, marks));
    return { stage, done: list.filter((i) => i.state === 'done').length, total: list.length, skipped: list.filter((i) => i.state === 'skipped').length, items: list };
  });
}

/** How many items of a stage still hold the project back (not done and not skipped). */
export const itemsLeft = (stage: ProjectStageDto): number => stage.items.filter((i) => i.state === 'todo' || i.state === 'locked').length;
