import type { RecordDetailDto, RecordPersonDto, RecordRowDto } from '@arweqah-platform/shared';
import type { RecordView } from '../../domain/types/project-record.types';

export type RecordNameOf = (userId: string | null) => RecordPersonDto | null;

export const toRecordRow = (r: RecordView, nameOf: RecordNameOf): RecordRowDto => ({ id: r.id, type: r.type, title: r.title, owner: nameOf(r.ownerUserId), ownerUserId: r.ownerUserId, recordedOn: r.recordedOn, status: r.status, severity: r.severity, sharedWithOwner: r.sharedWithOwner });

/** The detail adds the kind's own fields; a correspondence also carries the name and number of its deliverable. */
export function toRecordDetail(r: RecordView, nameOf: RecordNameOf, deliverable: { code: string; name: string } | null): RecordDetailDto {
  const data = r.type === 'corr' ? { ...r.data, deliverable } : r.data;
  return { ...toRecordRow(r, nameOf), data };
}
