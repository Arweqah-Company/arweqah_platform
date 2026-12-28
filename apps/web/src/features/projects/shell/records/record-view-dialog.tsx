import type { RecordDetailDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Button, Dialog, DialogFooter, DetailsDialog, FormField, Textarea } from '@/shared/ui';
import { useCloseRisk, useRecord, useReopenRisk } from '../../records-api';
import { useProjectKeys } from '../project-access';
import { personName } from '../targets/targets-model';
import { StateBadge, TypeBadge } from './record-badges';
import { recordKey } from './records-model';
import { ItemTasks } from '../item-tasks';

const text = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);

type Translate = (key: string, options?: Record<string, unknown>) => string;
interface ViewAction { title: string; ownerUserId: string | null; dueOn: string | null; done: boolean }

/** The facts of a meeting: its kind, who was there, what was decided, and each action with its state. */
function meetingRows(r: RecordDetailDto, t: Translate): [string, React.ReactNode][] {
  const d = r.data;
  const decisions = Array.isArray(d.decisions) ? (d.decisions as string[]) : [];
  const actions = Array.isArray(d.actions) ? (d.actions as ViewAction[]) : [];
  const attendees = Array.isArray(d.attendees) ? d.attendees.length : 0;
  return [
    [t('records.meetKind'), t(`records.meetKindOption.${String(d.kind)}`)],
    [t('records.attendees'), attendees ? t('records.attendeesCount', { n: attendees }) : null],
    [t('records.decisions'), decisions.length ? <ul className="list-disc ps-4">{decisions.map((x, i) => <li key={i}>{x}</li>)}</ul> : null],
    [t('records.actionsTitle'), actions.length ? <ul className="list-disc ps-4">{actions.map((a, i) => <li key={i}>{a.title}{a.dueOn ? ` · ${a.dueOn}` : ''} · {t(a.done ? 'records.actionDone' : 'records.actionOpen')}</li>)}</ul> : null],
  ];
}

type Rows = [string, React.ReactNode][];

/** What the owner party answered to a decision, with its note; empty while it waits. */
function ownerReply(reply: unknown, t: Translate): string | null {
  const r = reply as { answer: string; note: string; by: string } | null | undefined;
  return r ? `${t(`records.replyAnswer.${r.answer}`)} · ${r.by}${r.note ? ` — ${r.note}` : ''}` : null;
}

function simpleRows(r: RecordDetailDto, t: Translate): Rows {
  const d = r.data;
  if (r.type === 'risk') return [[t('records.probability'), String(d.probability)], [t('records.impact'), String(d.impact)], [t('records.category'), t(`records.riskCategory.${String(d.category)}`)], [t('records.mitigation'), text(d.mitigation)], [t('records.outcome'), text(d.outcome)], [t('records.share'), t(r.sharedWithOwner ? 'records.shareYes' : 'records.shareNo')]];
  if (r.type === 'dec') return [[t('records.details'), text(d.details)], [t('records.askOwner'), t(r.sharedWithOwner ? 'records.askOwnerYes' : 'records.shareNo')], [t('records.ownerReply'), ownerReply(d.ownerReply, t)]];
  if (r.type === 'lesson') return [[t('records.category'), t(`records.lessonCategory.${String(d.category)}`)], [t('records.phase'), t(`records.lessonPhase.${String(d.phase)}`)], [t('records.whatHappened'), text(d.whatHappened)], [t('records.recommendation'), text(d.recommendation)]];
  const deliverable = d.deliverable as { code: string; name: string } | null;
  return [[t('records.corrKind'), t(`records.corrKindOption.${String(d.kind)}`)], [t('records.deliverable'), deliverable ? `${deliverable.code} ${deliverable.name}` : null]];
}

/** The facts that belong to the kind of the record. */
function useKindRows(r: RecordDetailDto): Rows {
  const { t } = useTranslation('projects');
  const d = r.data;
  if (r.type === 'stake') return [[t('records.email'), <span dir="ltr">{String(d.email)}</span>], [t('records.phone'), text(d.phone)]];
  if (r.type === 'meet') return meetingRows(r, t);
  if (r.type === 'chg') return [[t('records.changeDuration'), d.durationImpact == null ? null : String(d.durationImpact)], [t('records.details'), text(d.description)]];
  return simpleRows(r, t);
}

function CloseRiskDialog({ projectId, id, onDone, onClose }: { projectId: string; id: string; onDone: () => void; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const close = useCloseRisk(projectId);
  const [outcome, setOutcome] = useState('');
  const guard = useSubmitGuard({ outcome: outcome.trim() === '' ? tc('validation.required') : undefined });
  const submit = async () => {
    try {
      await close.mutateAsync({ id, outcome: outcome.trim() });
      toast.success(t('records.closed'));
      onDone();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={t('records.closeTitle')}>
      <FormField label={`${t('records.outcome')} *`} hint={t('records.outcomeHint')} error={guard.error('outcome')}>{(p) => <Textarea {...p} rows={3} maxLength={2000} value={outcome} onChange={(e) => setOutcome(e.target.value)} />}</FormField>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button disabled={close.isPending} onClick={guard.run(submit)}>{t('records.closeAction')}</Button>
      </DialogFooter>
    </Dialog>
  );
}

function Buttons({ projectId, r, onEdit, onClose, onCloseRisk }: { projectId: string; r: RecordDetailDto; onEdit: () => void; onClose: () => void; onCloseRisk: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(projectId);
  const reopen = useReopenRisk(projectId);
  const canEdit = can(recordKey(r.type, 'edit'));
  return (
    <>
      {r.type === 'risk' && canEdit && (r.status === 'closed' ? <Button variant="secondary" disabled={reopen.isPending} onClick={() => reopen.mutate(r.id)}>{t('records.reopenAction')}</Button> : <Button onClick={onCloseRisk}>{t('records.closeAction')}</Button>)}
      {canEdit && <Button variant="secondary" onClick={onEdit}>{tc('actions.edit')}</Button>}
      <Button variant="secondary" onClick={onClose}>{tc('actions.close')}</Button>
    </>
  );
}

/** The details of a record: the common facts, the facts of its kind, and for a risk the buttons «Close the risk» / «Reopen». */
export function RecordViewDialog({ projectId, id, onEdit, onClose }: { projectId: string; id: string; onEdit: (r: RecordDetailDto) => void; onClose: () => void }) {
  const { t, i18n } = useTranslation('projects');
  const record = useRecord(projectId, id);
  const [closing, setClosing] = useState(false);
  const r = record.data;
  const kind = useKindRows(r ?? ({ type: 'corr', data: {} } as RecordDetailDto));
  if (!r) return null;
  if (closing) return <CloseRiskDialog projectId={projectId} id={id} onDone={() => setClosing(false)} onClose={() => setClosing(false)} />;
  return (
    <DetailsDialog
      title={r.title}
      rows={[[t('records.typeColumn'), <TypeBadge type={r.type} />], [t('records.state'), <StateBadge row={r} />], [t('records.owner'), personName(r.owner, i18n.language) || null], [t('records.recordedOn'), <span dir="ltr">{r.recordedOn}</span>], ...kind]}
      onClose={onClose}
      footer={<Buttons projectId={projectId} r={r} onEdit={() => onEdit(r)} onClose={onClose} onCloseRisk={() => setClosing(true)} />}
    >
      <div className="mt-4"><ItemTasks projectId={projectId} kind="record" id={r.id} /></div>
    </DetailsDialog>
  );
}
