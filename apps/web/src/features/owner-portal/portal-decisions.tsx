import type { PortalDecisionsDto } from '@arweqah-platform/shared';
import { Check, Gavel, MessageSquare, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/shared/lib/format-date';
import { Badge, ConfirmDialog, DataTable, EmptyState, RowAction, type Column } from '@/shared/ui';
import { usePortalAct, usePortalDecisions, usePortalMe } from './api';
import { ReasonDialog } from './portal-reason-dialog';

type Row = PortalDecisionsDto['rows'][number];
type Pending = { row: Row; kind: 'accept' | 'reject' | 'comment' } | null;
const TONE = { accept: 'success', reject: 'danger', comment: 'warning' } as const;

type Act = ReturnType<typeof usePortalAct>;

/** The window of the chosen answer: a plain confirmation for accept, a note (required) for reject and comment. */
function ReplyDialog({ pending, name, act, onSend, onClose }: { pending: NonNullable<Pending>; name: string; act: Act; onSend: (body: { answer: string; note?: string }) => void; onClose: () => void }) {
  const { t } = useTranslation('owner-portal');
  if (pending.kind === 'accept') return <ConfirmDialog open onOpenChange={(o) => !o && onClose()} title={t('decisions.acceptTitle', { title: pending.row.title })} description={t('act.recorded', { name })} confirmLabel={t('act.accept')} busy={act.isPending} onConfirm={() => onSend({ answer: 'accept' })} />;
  const reject = pending.kind === 'reject';
  return <ReasonDialog title={`${t(reject ? 'act.rejectChange' : 'act.comment')} · ${pending.row.title}`} label={t(reject ? 'act.reasonReject' : 'act.reasonComment')} confirm={t(reject ? 'act.rejectChange' : 'act.comment')} name={name} busy={act.isPending} error={act.error} onSubmit={(note) => onSend({ answer: pending.kind, note })} onClose={onClose} />;
}

/** «Decisions asked of you»: each with its answer once given; a decision still waiting has accept, reject and comment (the last two need a note). The answer is final. */
export function PortalDecisions({ token }: { token: string }) {
  const { t } = useTranslation('owner-portal');
  const decisions = usePortalDecisions(token);
  const act = usePortalAct(token);
  const me = usePortalMe(token);
  const [pending, setPending] = useState<Pending>(null);
  const name = me.data?.person.name ?? '';
  const send = (row: Row, body: { answer: string; note?: string }) => act.mutate({ path: `decisions/${row.id}/reply`, body }, { onSuccess: () => setPending(null) });
  const columns: Column<Row>[] = [
    { header: t('decisions.name'), cell: (r) => <div><b>{r.title}</b>{r.details && <p className="text-xs text-muted">{r.details}</p>}</div> },
    { header: t('decisions.recordedOn'), cell: (r) => formatDate(r.recordedOn) },
    { header: t('decisions.answer'), cell: (r) => (r.reply ? <div><Badge tone={TONE[r.reply.answer]}>{t(`decisions.answers.${r.reply.answer}`)}</Badge>{r.reply.note && <p className="text-xs text-muted">{r.reply.note}</p>}</div> : <Badge tone="info">{t('decisions.waiting')}</Badge>) },
    { header: t('decisions.actions'), cell: (r) => (r.reply ? null : (
      <span className="flex gap-1">
        <RowAction label={t('act.accept')} icon={Check} onClick={() => setPending({ row: r, kind: 'accept' })} />
        <RowAction label={t('act.rejectChange')} icon={X} danger onClick={() => setPending({ row: r, kind: 'reject' })} />
        <RowAction label={t('act.comment')} icon={MessageSquare} onClick={() => setPending({ row: r, kind: 'comment' })} />
      </span>
    )) },
  ];
  return (
    <>
      <DataTable caption={t('decisions.title')} columns={columns} rows={decisions.data?.rows} rowKey={(r) => r.id} isLoading={decisions.isPending} error={decisions.error} empty={<EmptyState icon={Gavel} title={t('decisions.empty')} />} />
      {pending && <ReplyDialog pending={pending} name={name} act={act} onSend={(body) => send(pending.row, body)} onClose={() => setPending(null)} />}
    </>
  );
}
