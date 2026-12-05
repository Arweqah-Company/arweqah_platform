import type { ProjectRequestDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { Badge, Select, Switch } from '@/shared/ui';
import { useProjectTeam, useRequestCall } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';

/** One change of the sync settings (share or assignee), with the error shown as a message. */
function useSave(projectId: string, request: ProjectRequestDto) {
  const { t: tc } = useTranslation();
  const call = useRequestCall(projectId);
  const save = async (path: string, body: unknown) => {
    try {
      await call.mutateAsync({ id: request.id, path, method: 'put', body });
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return { save, busy: call.isPending };
}

function ShareBlock({ projectId, request }: { projectId: string; request: ProjectRequestDto }) {
  const { t } = useTranslation('projects');
  const { save, busy } = useSave(projectId, request);
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-neutral-200 p-3">
      <span className="flex items-center justify-between gap-2"><b className="text-sm">{t('requests.syncTitle')}</b><Badge tone={request.sharedWithOwner ? 'success' : 'neutral'}>{t(request.sharedWithOwner ? 'requests.visible' : 'requests.hidden')}</Badge></span>
      <label className="flex items-center gap-3 text-sm"><Switch checked={request.sharedWithOwner} disabled={busy} onChange={(shared) => void save('/share', { shared })} label={t('requests.shareToggle')} />{t('requests.shareToggle')}</label>
    </div>
  );
}

function AssignBlock({ projectId, request }: { projectId: string; request: ProjectRequestDto }) {
  const { t, i18n } = useTranslation('projects');
  const { save } = useSave(projectId, request);
  const team = useProjectTeam(projectId, true);
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-neutral-200 p-3">
      <label htmlFor="request-assignee" className="text-sm font-bold">{t('requests.assigneeLabel')}</label>
      <Select id="request-assignee" searchable value={request.assignee?.userId ?? ''} onChange={(e) => void save('/assignee', { assigneeUserId: e.target.value || null })}>
        <option value="">{t('requests.noAssignee')}</option>
        {(team.data?.members ?? []).map((m) => <option key={m.userId} value={m.userId}>{(i18n.language === 'ar' ? m.nameAr : m.nameEn) || m.nameAr}</option>)}
      </Select>
    </div>
  );
}

/** The sync with the owner party: a request from the team can be shown or hidden from them (needs the share key); one from the owner party gets its person in charge from the team (needs the assign key). Only while the request is open. */
export function RequestSync({ projectId, request }: { projectId: string; request: ProjectRequestDto }) {
  const { can } = useProjectKeys(projectId);
  if (!request.holder) return null;
  if (request.origin === 'team') return can(PROJECT_KEYS.reqShare) ? <ShareBlock projectId={projectId} request={request} /> : null;
  return can(PROJECT_KEYS.reqAssign) ? <AssignBlock projectId={projectId} request={request} /> : null;
}
