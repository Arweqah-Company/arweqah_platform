import { REPORT_OPTIONAL_SECTIONS, REPORT_STATUSES, type ReportDetailDto, type ReportDraftInput } from '@arweqah-platform/shared';
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useLiveError } from '@/shared/lib/live-validation';
import { Button, DateInput, Dialog, DialogFooter, FormField, Input, RowAction, Select, Switch, Textarea } from '@/shared/ui';
import { useSaveReport } from '../../reports-api';
import { commentSections, draftOf, summaryReady } from './reports-model';

type SetDraft = (patch: Partial<ReportDraftInput>) => void;

function Comments({ draft, set }: { draft: ReportDraftInput; set: SetDraft }) {
  const { t } = useTranslation('projects');
  const comments = draft.sections.comments;
  return (
    <div className="flex flex-col gap-3">
      {commentSections(draft.sections.on).map((s) => (
        <FormField key={s} label={t('reports.commentUnder', { section: t(`reports.section.${s}`) })}>
          {(p) => <Textarea {...p} rows={2} maxLength={1000} value={comments[s] ?? ''} onChange={(e) => set({ sections: { ...draft.sections, comments: { ...comments, [s]: e.target.value } } })} />}
        </FormField>
      ))}
    </div>
  );
}

function SectionSwitches({ draft, set }: { draft: ReportDraftInput; set: SetDraft }) {
  const { t } = useTranslation('projects');
  const toggle = (s: (typeof REPORT_OPTIONAL_SECTIONS)[number], on: boolean) => set({ sections: { ...draft.sections, on: on ? [...draft.sections.on, s] : draft.sections.on.filter((x) => x !== s) } });
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium">{t('reports.optionalSections')}</legend>
      {REPORT_OPTIONAL_SECTIONS.map((s) => <label key={s} className="flex items-center justify-between gap-3 text-sm">{t(`reports.section.${s}`)}<Switch label={t(`reports.section.${s}`)} checked={draft.sections.on.includes(s)} onChange={(on) => toggle(s, on)} /></label>)}
    </fieldset>
  );
}

function ExtraSections({ draft, set }: { draft: ReportDraftInput; set: SetDraft }) {
  const { t } = useTranslation('projects');
  const extra = draft.sections.extra;
  const put = (next: typeof extra) => set({ sections: { ...draft.sections, extra: next } });
  return (
    <div className="flex flex-col gap-2">
      {extra.map((e, i) => (
        <div key={i} className="flex flex-col gap-2 rounded-xl border border-neutral-200 p-3">
          <div className="flex items-center gap-2"><Input aria-label={t('reports.extraTitle')} placeholder={t('reports.extraTitle')} maxLength={120} value={e.title} onChange={(ev) => put(extra.map((x, j) => (j === i ? { ...x, title: ev.target.value } : x)))} /><RowAction danger label={t('reports.removeExtra')} icon={Trash2} onClick={() => put(extra.filter((_, j) => j !== i))} /></div>
          <Textarea aria-label={t('reports.extraBody')} rows={2} maxLength={4000} value={e.body} onChange={(ev) => put(extra.map((x, j) => (j === i ? { ...x, body: ev.target.value } : x)))} />
        </div>
      ))}
      {extra.length < 10 && <Button variant="secondary" onClick={() => put([...extra, { title: '', body: '' }])}><Plus className="size-4" aria-hidden />{t('reports.addExtra')}</Button>}
    </div>
  );
}

function PeriodAndStatus({ draft, set, computed, canStatus }: { draft: ReportDraftInput; set: SetDraft; computed: string; canStatus: boolean }) {
  const { t } = useTranslation('projects');
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField label={t('reports.from')}>{(p) => <DateInput {...p} value={draft.periodFrom} onChange={(e) => set({ periodFrom: e.target.value })} />}</FormField>
      <FormField label={t('reports.to')}>{(p) => <DateInput {...p} value={draft.periodTo} onChange={(e) => set({ periodTo: e.target.value })} />}</FormField>
      <FormField label={t('reports.declared')} hint={t('reports.computed', { status: t(`reports.status.${computed}`) })}>
        {(p) => <Select {...p} disabled={!canStatus} value={draft.declaredStatus} onChange={(e) => set({ declaredStatus: e.target.value as ReportDraftInput['declaredStatus'] })}>{REPORT_STATUSES.map((s) => <option key={s} value={s}>{t(`reports.status.${s}`)}</option>)}</Select>}
      </FormField>
    </div>
  );
}

interface Props { projectId: string; report: ReportDetailDto; canStatus: boolean; canShare: boolean; onClose: () => void }

/** Edits a draft: the period, the declared status (the computed one is the hint), the summary (needed to issue), the sections, a comment under each and the extra views. */
export function ReportEditorDialog({ projectId, report, canStatus, canShare, onClose }: Props) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const save = useSaveReport(projectId);
  const [draft, setDraft] = useState<ReportDraftInput>(() => draftOf(report));
  const set: SetDraft = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const summary = useLiveError(draft.summary, (v) => (summaryReady(v) ? undefined : t('reports.summaryRequired')));
  const submit = async () => {
    try {
      await save.mutateAsync({ ...draft, id: report.id });
      toast.success(t('reports.draftSaved'));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <Dialog open wide onOpenChange={(o) => !o && onClose()} title={t('reports.editTitle', { n: report.number })}>
      <div className="flex flex-col gap-4">
        <PeriodAndStatus draft={draft} set={set} computed={report.figures.computedStatus} canStatus={canStatus} />
        <FormField label={`${t('reports.summary')} *`} error={summary.error}>{(p) => <Textarea {...p} rows={4} maxLength={4000} placeholder={t('reports.summaryPlaceholder')} onBlur={summary.onBlur} value={draft.summary} onChange={(e) => set({ summary: e.target.value })} />}</FormField>
        <SectionSwitches draft={draft} set={set} />
        <Comments draft={draft} set={set} />
        <ExtraSections draft={draft} set={set} />
        {canShare && <label className="flex items-center justify-between gap-3 text-sm">{t('reports.shareOnIssue')}<Switch label={t('reports.shareOnIssue')} checked={draft.sharedWithOwner} onChange={(v) => set({ sharedWithOwner: v })} /></label>}
      </div>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button disabled={save.isPending} onClick={submit}>{t('reports.saveDraft')}</Button>
      </DialogFooter>
    </Dialog>
  );
}
