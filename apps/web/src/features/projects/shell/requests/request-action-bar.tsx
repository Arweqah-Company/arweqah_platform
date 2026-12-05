import { projectRequestFlow, type ProjectRequestDto } from '@arweqah-platform/shared';
import { ArrowRightLeft, Ban, CalendarClock, Check, PenLine, Trash2, X, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { Button } from '@/shared/ui';
import { useRequestCall } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';

export type RequestWindow = { kind: 'edit' | 'due' | 'reject' | 'cancel' | 'delete'; request: ProjectRequestDto } | null;

interface Choice {
  id: string;
  show: boolean;
  label: string;
  icon: LucideIcon;
  variant?: 'secondary' | 'danger';
  run: () => void;
}

/** Which buttons the step of the request and the team role allow. */
function shows(r: ProjectRequestDto, can: (key: string) => boolean) {
  const open = r.holder !== null;
  const respond = open && r.holder === 'owner' && can(PROJECT_KEYS.reqRespond);
  return {
    advance: open && r.holder === 'team' && can(PROJECT_KEYS.reqAdvance),
    accept: respond,
    reject: respond && r.type === 'approval',
    due: open && can(PROJECT_KEYS.reqDue),
    edit: open && can(PROJECT_KEYS.reqEdit),
    cancel: open && can(PROJECT_KEYS.reqCancel),
    delete: can(PROJECT_KEYS.reqDelete),
  };
}

/** The buttons of the request's view: only what the team role of the person allows and what the step allows. */
export function RequestActionBar({ projectId, request, onWindow, onClose }: { projectId: string; request: ProjectRequestDto; onWindow: (w: RequestWindow) => void; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(projectId);
  const call = useRequestCall(projectId);
  const next = projectRequestFlow(request.origin, request.type)[request.step + 1];
  const run = async (path: string, body?: unknown) => {
    try {
      await call.mutateAsync({ id: request.id, path, body });
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  const ask = (kind: NonNullable<RequestWindow>['kind']) => () => onWindow({ kind, request });
  const show = shows(request, can);
  const choices: Choice[] = [
    { id: 'advance', show: show.advance, label: t('requests.moveTo', { step: t(`requests.step.${next?.key}`) }), icon: ArrowRightLeft, run: () => void run('/advance') },
    { id: 'accept', show: show.accept, label: t('requests.recordAccept'), icon: Check, run: () => void run('/respond', { decision: 'accept' }) },
    { id: 'reject', show: show.reject, label: t('requests.recordReject'), icon: X, variant: 'secondary', run: ask('reject') },
    { id: 'due', show: show.due, label: t('requests.changeDue'), icon: CalendarClock, variant: 'secondary', run: ask('due') },
    { id: 'edit', show: show.edit, label: tc('actions.edit'), icon: PenLine, variant: 'secondary', run: ask('edit') },
    { id: 'cancel', show: show.cancel, label: t('requests.cancel'), icon: Ban, variant: 'secondary', run: ask('cancel') },
    { id: 'delete', show: show.delete, label: tc('actions.delete'), icon: Trash2, variant: 'danger', run: ask('delete') },
  ];
  return (
    <div className="flex flex-wrap justify-end gap-2">
      {choices.filter((c) => c.show).map(({ id, label, icon: Icon, variant, run: go }) => <Button key={id} variant={variant} disabled={call.isPending} onClick={go}><Icon className="size-4" aria-hidden />{label}</Button>)}
    </div>
  );
}
