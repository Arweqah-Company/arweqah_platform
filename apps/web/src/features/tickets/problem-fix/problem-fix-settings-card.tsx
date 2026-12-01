import { PROBLEM_FIX_LIMITS, PROBLEM_FIX_MODES, type ProblemFixMode, type ProblemFixSettingsDto } from '@arweqah-platform/shared';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { usePermissions } from '@/core/permissions/can';
import { errorMessage } from '@/shared/lib/error-message';
import { Alert, Button, FormField, Input, MultiCombobox } from '@/shared/ui';
import { useProblemFixSettings, useProblemFixTypes, useSaveProblemFixSettings } from './api';
import { PROBLEM_FIX_KEYS } from './keys';

type Limit = keyof typeof PROBLEM_FIX_LIMITS;
type Form = { enabled: boolean; mode: ProblemFixMode; ticketTypeIds: string[] } & Record<Limit, string>;

const LIMITS = Object.keys(PROBLEM_FIX_LIMITS) as Limit[];
const inRange = (limit: Limit, text: string): boolean => {
  const n = Number(text);
  const { min, max } = PROBLEM_FIX_LIMITS[limit];
  return text !== '' && Number.isInteger(n) && n >= min && n <= max;
};

function ModeChoice({ mode, value, disabled, onChange }: { mode: ProblemFixMode; value: ProblemFixMode; disabled: boolean; onChange: (mode: ProblemFixMode) => void }) {
  const { t } = useTranslation('tickets');
  return (
    <label className="flex items-start gap-3 rounded-2xl border border-neutral-200 p-3 text-sm has-[:checked]:border-link has-[:checked]:bg-petrol-50">
      <input type="radio" name="problem-fix-mode" className="mt-0.5 size-5 accent-petrol-800" disabled={disabled} checked={value === mode} onChange={() => onChange(mode)} />
      <span>
        <span className="block font-bold text-fg">{t(`fix.mode.${mode}.name`)}</span>
        <span className="block text-muted">{t(`fix.mode.${mode}.what`)}</span>
      </span>
    </label>
  );
}

/** The ticket types the button is offered on: any open ticket of a picked type (a report or an ordinary one). */
function TypesField({ value, disabled, onChange }: { value: string[]; disabled: boolean; onChange: (ids: string[]) => void }) {
  const { t, i18n } = useTranslation('tickets');
  const types = useProblemFixTypes();
  const ar = i18n.language === 'ar';
  const options = (types.data ?? []).map((o) => ({ value: o.id, label: ar ? o.nameAr : o.nameEn, hint: ar ? o.deskNameAr : o.deskNameEn }));
  const chosen = options.filter((o) => value.includes(o.value)).map((o) => o.label);
  const loading = types.isPending;
  return (
    <FormField label={t('fixSettings.types')} hint={t('fixSettings.typesHint')}>
      {(p) => (
        <>
          <MultiCombobox id={p.id} aria-describedby={p['aria-describedby']} label={t('fixSettings.types')} values={value} options={options} disabled={disabled || loading || types.isError} onChange={onChange} />
          {types.isError && (
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <Alert>{t('fixSettings.typesFailed')}</Alert>
              <Button variant="secondary" onClick={() => void types.refetch()}>{t('fixSettings.typesRetry')}</Button>
            </div>
          )}
          {loading && <p role="status" className="mt-1 text-sm text-muted">{t('fixSettings.typesLoading')}</p>}
          {!loading && !types.isError && <p className="mt-1 text-sm text-muted">{chosen.length > 0 ? chosen.join(t('fixSettings.separator')) : t('fixSettings.typesNone')}</p>}
        </>
      )}
    </FormField>
  );
}

function SettingsForm({ initial }: { initial: ProblemFixSettingsDto }) {
  const { t } = useTranslation('tickets');
  const { t: tc } = useTranslation();
  const { can } = usePermissions();
  const canEdit = can(PROBLEM_FIX_KEYS.settingsEdit);
  // «Dev and live» merges into main: only the owner (tickets.fix_live) may choose it; others see it only when it is already the saved mode, locked.
  const canLive = can(PROBLEM_FIX_KEYS.live);
  const save = useSaveProblemFixSettings();
  const [form, setForm] = useState<Form>({ enabled: initial.enabled, mode: initial.mode, ticketTypeIds: initial.ticketTypeIds, maxRunsPerDay: String(initial.maxRunsPerDay), maxFiles: String(initial.maxFiles), maxLines: String(initial.maxLines) });
  const complete = LIMITS.every((l) => inRange(l, form[l]));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await save.mutateAsync({ enabled: form.enabled, mode: form.mode, ticketTypeIds: form.ticketTypeIds, maxRunsPerDay: Number(form.maxRunsPerDay), maxFiles: Number(form.maxFiles), maxLines: Number(form.maxLines) });
      toast.success(t('fixSettings.saved'));
    } catch {
      /* shown above the form */
    }
  };
  return (
    <form onSubmit={(e) => void submit(e)} noValidate className="flex flex-col gap-4">
      {save.isError && <Alert>{errorMessage(tc, save.error)}</Alert>}
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" className="mt-0.5 size-5 accent-petrol-800" disabled={!canEdit} checked={form.enabled} onChange={(e) => setForm((f) => ({ ...f, enabled: e.target.checked }))} />
        <span>
          <span className="block font-medium text-fg">{t('fixSettings.enabled')}</span>
          <span className="block text-muted">{t('fixSettings.enabledHint')}</span>
        </span>
      </label>
      <TypesField value={form.ticketTypeIds} disabled={!canEdit} onChange={(ticketTypeIds) => setForm((f) => ({ ...f, ticketTypeIds }))} />
      <fieldset className="flex flex-col gap-2" disabled={!canEdit}>
        <legend className="mb-1 text-sm font-medium">{t('fixSettings.mode')}</legend>
        {PROBLEM_FIX_MODES.filter((m) => m !== 'dev_and_live' || canLive || initial.mode === 'dev_and_live').map((m) => <ModeChoice key={m} mode={m} value={form.mode} disabled={!canEdit || (m === 'dev_and_live' && !canLive)} onChange={(mode) => setForm((f) => ({ ...f, mode }))} />)}
      </fieldset>
      {form.mode === 'dev_and_live' && <Alert tone="warning">{t('fixSettings.liveWarning')}</Alert>}
      {LIMITS.map((limit) => (
        <FormField key={limit} label={t(`fixSettings.${limit}`)} hint={t(`fixSettings.${limit}Hint`)} error={inRange(limit, form[limit]) ? undefined : t('fixSettings.range', PROBLEM_FIX_LIMITS[limit])}>
          {(p) => <Input {...p} type="number" dir="ltr" inputMode="numeric" disabled={!canEdit} value={form[limit]} onChange={(e) => setForm((f) => ({ ...f, [limit]: e.target.value }))} />}
        </FormField>
      ))}
      {canEdit && <div className="flex justify-end"><Button type="submit" disabled={!complete || save.isPending}>{t('fixSettings.save')}</Button></div>}
    </form>
  );
}

/** Settings → Problem reports → «Automatic fix»: on or off, the ticket types it is offered on, how far a run may go, and the daily, file and line limits. Read with the report settings' key, changed with its own. */
export function ProblemFixSettingsCard() {
  const { t } = useTranslation('tickets');
  const { t: tc } = useTranslation();
  const settings = useProblemFixSettings();
  return (
    <section aria-labelledby="problem-fix-settings-title" data-tour="problem-fix-settings" className="mt-6 max-w-xl rounded-[var(--radius-panel)] border border-neutral-200 bg-white p-5">
      <h2 id="problem-fix-settings-title" className="text-lg font-bold">{t('fixSettings.title')}</h2>
      <p className="mb-4 mt-1 text-sm text-muted">{t('fixSettings.description')}</p>
      {settings.isError && <Alert>{errorMessage(tc, settings.error)}</Alert>}
      {!settings.data && !settings.isError && <p role="status" className="text-sm text-muted">{t('problemReportSettings.loading')}</p>}
      {settings.data && <SettingsForm initial={settings.data} />}
    </section>
  );
}
