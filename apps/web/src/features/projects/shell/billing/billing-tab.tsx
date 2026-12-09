import { DEFAULT_INVOICE_ORDER, INVOICE_STAGES, type InvoiceSettingsDto, type InvoiceStageId } from '@arweqah-platform/shared';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Alert, Badge, Button, DateInput, FormField, Input, RowAction } from '@/shared/ui';
import { useInvoiceSettings, useSaveInvoiceSettings } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';

const stageOf = (id: InvoiceStageId) => INVOICE_STAGES.find((s) => s.id === id)!;

/** Settings → «Billing path»: the five fixed stages with their steps and the role of each, moved up or down; then «from», the issue days and the certificate alert days, saved together. */
export function BillingTab({ projectId }: { projectId: string }) {
  const { t } = useTranslation('projects');
  const settings = useInvoiceSettings(projectId, true);
  if (settings.error) return <Alert tone="danger">{t('billing.loadFailed')}</Alert>;
  if (!settings.data) return <div role="status" className="h-40 animate-pulse rounded-3xl bg-neutral-50" aria-label={t('settings.tab.invoice')} />;
  return <BillingForm projectId={projectId} saved={settings.data} />;
}

function BillingForm({ projectId, saved }: { projectId: string; saved: InvoiceSettingsDto }) {
  const { t, i18n } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(projectId);
  const save = useSaveInvoiceSettings(projectId);
  const [draft, setDraft] = useState(saved);
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const editable = can(PROJECT_KEYS.invoicePath);
  const guard = useSubmitGuard({ issueDays: draft.issueDays < 1 ? t('billing.positiveNumber') : undefined, certAlertDays: draft.certAlertDays < 1 ? t('billing.positiveNumber') : undefined });
  const submit = async (next: InvoiceSettingsDto, done: string) => {
    try {
      await save.mutateAsync(next);
      setDraft(next);
      toast.success(done);
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  const move = (index: number, by: -1 | 1) => {
    const order = [...draft.stageOrder];
    [order[index], order[index + by]] = [order[index + by] as InvoiceStageId, order[index] as InvoiceStageId];
    return submit({ ...draft, stageOrder: order }, t(by === -1 ? 'billing.movedUp' : 'billing.movedDown'));
  };
  const draftBeforeInvoice = draft.stageOrder.indexOf('inv') < draft.stageOrder.indexOf('draft');
  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-3 rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm shadow-ink/5">
        <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-bold">{t('settings.tab.invoice')}</h2><Badge tone="info">{t('billing.fixed')}</Badge></div>
        <p className="text-sm text-muted">{t('billing.note')}</p>
        <ol className="flex flex-col gap-2">
          {draft.stageOrder.map((id, i) => {
            const stage = stageOf(id);
            return (
              <li key={id} className="flex items-start justify-between gap-3 rounded-2xl border border-neutral-200 px-3 py-2.5">
                <span className="flex flex-col gap-1.5">
                  <span className="flex items-center gap-2"><span className="grid size-6 place-items-center rounded-full bg-neutral-50 text-xs font-bold">{i + 1}</span><b>{stage[lang]}</b>{(lang === 'ar' ? stage.noteAr : stage.noteEn) && <span className="text-xs text-muted">{lang === 'ar' ? stage.noteAr : stage.noteEn}</span>}</span>
                  {stage.steps.length > 0 ? <span className="flex flex-wrap gap-1.5 text-xs">{stage.steps.map((step) => <span key={step.ar} className="rounded-full border border-neutral-200 px-2.5 py-0.5">{step[lang]} <em className="not-italic text-muted">{lang === 'ar' ? step.roleAr : step.roleEn}</em></span>)}</span> : <span className="text-xs text-muted">{t('billing.auto')}</span>}
                </span>
                {editable && (
                  <span className="flex">
                    <RowAction label={t('billing.up')} icon={ArrowUp} disabled={i === 0 || save.isPending} onClick={() => move(i, -1)} />
                    <RowAction label={t('billing.down')} icon={ArrowDown} disabled={i === draft.stageOrder.length - 1 || save.isPending} onClick={() => move(i, 1)} />
                  </span>
                )}
              </li>
            );
          })}
        </ol>
        {draftBeforeInvoice && <Alert tone="warning">{t('billing.orderWarning')}</Alert>}
        {editable && <div><Button variant="secondary" size="sm" disabled={save.isPending} onClick={() => submit({ ...draft, stageOrder: [...DEFAULT_INVOICE_ORDER] }, t('billing.reset'))}>{t('billing.defaultOrder')}</Button></div>}
      </section>
      <section className="flex flex-col gap-3 rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm shadow-ink/5">
        <h2 className="text-lg font-bold">{t('billing.durations')}</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField label={t('billing.from')}>{(p) => <DateInput {...p} disabled={!editable} value={draft.effectiveFrom ?? ''} onChange={(e) => setDraft({ ...draft, effectiveFrom: e.target.value || null })} />}</FormField>
          <FormField label={`${t('billing.issueDays')} *`} error={guard.error('issueDays')}>{(p) => <Input {...p} type="number" min={1} max={90} disabled={!editable} value={draft.issueDays} onChange={(e) => setDraft({ ...draft, issueDays: Number(e.target.value) })} />}</FormField>
          <FormField label={`${t('billing.alertDays')} *`} error={guard.error('certAlertDays')}>{(p) => <Input {...p} type="number" min={1} max={365} disabled={!editable} value={draft.certAlertDays} onChange={(e) => setDraft({ ...draft, certAlertDays: Number(e.target.value) })} />}</FormField>
        </div>
        {editable && <div><Button size="sm" disabled={save.isPending} onClick={guard.run(() => submit(draft, t('billing.saved')))}>{tc('actions.save')}</Button></div>}
      </section>
    </div>
  );
}
