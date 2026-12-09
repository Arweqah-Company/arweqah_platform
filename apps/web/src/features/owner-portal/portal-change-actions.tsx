import type { PortalChangeDto } from '@arweqah-platform/shared';
import { Check, MessageSquare, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog, RowAction } from '@/shared/ui';
import { usePortalAct, usePortalMe } from './api';
import { ReasonDialog } from './portal-reason-dialog';

type Pending = { change: PortalChangeDto; kind: 'accept' | 'reject' | 'comment' } | null;

/** The three things the owner party can do to a change request the team sent (accept; reject or comment, each with a reason): the row's icons and the windows they open. Only a request still awaiting a decision has them. */
export function useChangeActions(token: string): { actions: (c: PortalChangeDto) => ReactNode; dialogs: ReactNode } {
  const { t } = useTranslation('owner-portal');
  const act = usePortalAct(token);
  const me = usePortalMe(token);
  const [pending, setPending] = useState<Pending>(null);
  const name = me.data?.person.name ?? '';
  const send = (path: string, body?: unknown) => act.mutate({ path, body }, { onSuccess: () => setPending(null) });
  const actions = (c: PortalChangeDto) =>
    c.status === 'sent' ? (
      <>
        <RowAction label={t('act.accept')} icon={Check} onClick={() => setPending({ change: c, kind: 'accept' })} />
        <RowAction label={t('act.rejectChange')} icon={X} danger onClick={() => setPending({ change: c, kind: 'reject' })} />
        <RowAction label={t('act.comment')} icon={MessageSquare} onClick={() => setPending({ change: c, kind: 'comment' })} />
      </>
    ) : null;
  const dialogs = pending && (pending.kind === 'accept' ? (
    <ConfirmDialog open onOpenChange={(o) => !o && setPending(null)} title={t('act.acceptTitle', { title: pending.change.title })} description={t('act.recorded', { name })} confirmLabel={t('act.accept')} busy={act.isPending} onConfirm={() => send(`changes/${pending.change.id}/accept`)} />
  ) : (
    <ReasonDialog title={`${t(pending.kind === 'reject' ? 'act.rejectChange' : 'act.comment')} · ${pending.change.title}`} label={t(pending.kind === 'reject' ? 'act.reasonReject' : 'act.reasonComment')} confirm={t(pending.kind === 'reject' ? 'act.rejectChange' : 'act.comment')} name={name} busy={act.isPending} error={act.error} onSubmit={(reason) => send(`changes/${pending.change.id}/${pending.kind}`, { reason })} onClose={() => setPending(null)} />
  ));
  return { actions, dialogs };
}
