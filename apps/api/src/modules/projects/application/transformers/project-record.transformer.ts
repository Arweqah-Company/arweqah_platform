import type { RecordDetailDto, RecordPersonDto, RecordRowDto } from '@arweqah-platform/shared';
import { actionsOf, meetingStatus } from '../../domain/rules/meeting-actions';
import type { RecordView } from '../../domain/types/project-record.types';

export type RecordNameOf = (userId: string | null) => RecordPersonDto | null;

/** A meeting's status and open actions come from its actions (see `meetingStatus`); the other kinds keep their own. */
export function toRecordRow(r: RecordView, nameOf: RecordNameOf, today = ''): RecordRowDto {
  const actions = r.type === 'meet' ? actionsOf(r.data) : [];
  const status = r.type === 'meet' ? meetingStatus(actions, today) : r.status;
  return { id: r.id, type: r.type, title: r.title, owner: nameOf(r.ownerUserId), ownerUserId: r.ownerUserId, recordedOn: r.recordedOn, status, severity: r.severity, sharedWithOwner: r.sharedWithOwner, openActions: actions.filter((a) => !a.done).length };
}

/** The detail adds the kind's own fields; a correspondence also carries the name and number of its deliverable. */
export function toRecordDetail(r: RecordView, nameOf: RecordNameOf, extra: { deliverable: { code: string; name: string } | null; today: string }): RecordDetailDto {
  const data = r.type === 'corr' ? { ...r.data, deliverable: extra.deliverable } : r.data;
  return { ...toRecordRow(r, nameOf, extra.today), data };
}
