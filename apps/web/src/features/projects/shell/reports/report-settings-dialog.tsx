import { REPORT_FREQUENCIES, REPORT_OPTIONAL_SECTIONS, REPORT_OWNER_DETAILS, REPORT_OWNER_SECTIONS, type ReportSettingsDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { Button, Dialog, DialogFooter, FormField, Input, Select, Switch } from '@/shared/ui';
import { useReportSettings, useSaveReportSettings } from '../../reports-api';

const THRESHOLDS = ['onTrackGap', 'atRiskGap', 'onTrackLate', 'atRiskLate'] as const;

function Form({ projectId, initial, onClose }: { projectId: string; initial: ReportSettingsDto; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const save = useSaveReportSettings(projectId);
  const [form, setForm] = useState<ReportSettingsDto>(initial);
  const toggle = (s: (typeof REPORT_OPTIONAL_SECTIONS)[number], on: boolean) => setForm({ ...form, ownerSections: on ? [...form.ownerSections, s] : form.ownerSections.filter((x) => x !== s) });
  const submit = async () => {
    try {
      await save.mutateAsync(form);
      toast.success(t('reports.settingsSaved'));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label={t('reports.frequency')}>{(p) => <Select {...p} value={form.frequency} onChange={(e) => setForm({ ...form, frequency: e.target.value as ReportSettingsDto['frequency'] })}>{REPORT_FREQUENCIES.map((f) => <option key={f} value={f}>{t(`reports.frequencyOf.${f}`)}</option>)}</Select>}</FormField>
        <FormField label={t('reports.ownerDetail')}>{(p) => <Select {...p} value={form.ownerDetail} onChange={(e) => setForm({ ...form, ownerDetail: e.target.value as ReportSettingsDto['ownerDetail'] })}>{REPORT_OWNER_DETAILS.map((d) => <option key={d} value={d}>{t(`reports.detailOf.${d}`)}</option>)}</Select>}</FormField>
      </div>
      <fieldset className="mt-4 flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">{t('reports.ownerSections')}</legend>
        {REPORT_OWNER_SECTIONS.map((s) => <label key={s} className="flex items-center justify-between gap-3 text-sm">{t(`reports.section.${s}`)}<Switch label={t(`reports.section.${s}`)} checked={form.ownerSections.includes(s)} onChange={(on) => toggle(s, on)} /></label>)}
      </fieldset>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {THRESHOLDS.map((k) => <FormField key={k} label={t(`reports.threshold.${k}`)}>{(p) => <Input {...p} dir="ltr" type="number" min={0} max={100} value={form.thresholds[k]} onChange={(e) => setForm({ ...form, thresholds: { ...form.thresholds, [k]: Number(e.target.value) } })} />}</FormField>)}
      </div>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button disabled={save.isPending} onClick={submit}>{tc('actions.save')}</Button>
      </DialogFooter>
    </>
  );
}

/** «Report settings»: how often, what the owner party's copy may hold, and the limits of the computed status. */
export function ReportSettingsDialog({ projectId, onClose }: { projectId: string; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const settings = useReportSettings(projectId);
  return <Dialog open wide onOpenChange={(o) => !o && onClose()} title={t('reports.settingsTitle')}>{settings.data && <Form projectId={projectId} initial={settings.data} onClose={onClose} />}</Dialog>;
}
