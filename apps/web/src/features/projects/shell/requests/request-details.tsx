import { projectRequestCode, type ProjectRequestDto } from '@arweqah-platform/shared';
import { Alert, DetailsDialog, FileChip } from '@/shared/ui';
import { useTranslation } from 'react-i18next';
import { formatDateTime } from '@/shared/lib/format-date';
import { ActionLog } from './request-action-log';
import { DirectionBadge, PriorityBadge, StateBadge, TypeBadge } from './request-badges';
import { RequestActionBar, type RequestWindow } from './request-action-bar';
import { RequestAttach } from './request-attach';
import { RequestConversation } from './request-conversation';
import { RequestStepper } from './request-stepper';
import { RequestSync } from './request-sync';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { ItemTasks } from '../item-tasks';

const person = (p: ProjectRequestDto['assignee'], lang: string) => (p ? (lang === 'ar' ? p.nameAr : p.nameEn) || p.nameAr : null);

/** The request's view: the steps, the facts, the files and the action log, with the actions the person's role allows. */
export function RequestDetails({ projectId, request, onClose, onWindow }: { projectId: string; request: ProjectRequestDto; onClose: () => void; onWindow: (w: RequestWindow) => void }) {
  const { t, i18n } = useTranslation('projects');
  const base = `/projects/${projectId}/requests/${request.id}/files`;
  const { can } = useProjectKeys(projectId);
  return (
    <DetailsDialog
      title={`${projectRequestCode(request.seq)} · ${request.title}`}
      rows={[
        [t('requests.col.direction'), <DirectionBadge origin={request.origin} />],
        [t('requests.col.type'), <TypeBadge type={request.type} />],
        [t('requests.col.priority'), <PriorityBadge priority={request.priority} />],
        [t('requests.col.state'), <StateBadge request={request} />],
        [t('requests.col.due'), <span dir="ltr">{formatDateTime(request.dueAt)}</span>],
        [t('requests.createdBy'), person(request.createdBy, i18n.language)],
        [t('requests.assignee'), person(request.assignee, i18n.language)],
        [t('requests.description'), request.description || null],
      ]}
      onClose={onClose}
      footer={<RequestActionBar projectId={projectId} request={request} onWindow={onWindow} onClose={onClose} />}
    >
      <div className="mt-4 grid gap-3">
        <RequestStepper request={request} />
        {request.dueReason && <Alert tone="info">{t('requests.dueReason', { reason: request.dueReason })}</Alert>}
        {request.holder === 'owner' && can(PROJECT_KEYS.reqRecordOwnerReply) && <Alert tone="info">{t('requests.recordHint')}</Alert>}
        {request.rejectedByOwner && <Alert tone="warning">{t('requests.rejectedNote')}</Alert>}
        {request.files.length > 0 && <div className="flex flex-wrap gap-2">{request.files.map((f) => <FileChip key={f.id} file={{ name: f.name, contentType: f.contentType ?? '', previewPath: `${base}/${f.id}/preview`, downloadUrl: `/api${base}/${f.id}/content` }} />)}</div>}
        <RequestSync projectId={projectId} request={request} />
        <RequestAttach projectId={projectId} request={request} />
      </div>
      <div className="mt-4"><RequestConversation projectId={projectId} request={request} /></div>
      <div className="mt-4"><ItemTasks projectId={projectId} kind="request" id={request.id} /></div>
      <ActionLog request={request} />
    </DetailsDialog>
  );
}
