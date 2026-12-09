import { PROJECT_STAGES, STAGE_LINK_KINDS, STAGE_LIST_CONDITIONS, type StageLinkKind, type StageListDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useProjectDocuments } from '@/features/project-documents';
import { errorMessage } from '@/shared/lib/error-message';
import { useRules } from '@/shared/lib/live-validation';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Alert, Combobox, Dialog, FormField, Input, SaveBar } from '@/shared/ui';
import { useSaveStageItem } from './api';
import { useStageName } from './stage-list';

interface Props {
  item: StageListDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export interface StageForm { stage: number | null; name: string; linkKind: StageLinkKind; linkRef: string }

export const isStageFormValid = (f: StageForm) => f.stage !== null && f.name.trim().length >= 2 && (f.linkKind === 'none' || f.linkRef !== '');

/** What is wrong with the form now, field by field (name, stage, linkRef): pass it to `useSubmitGuard`. */
export function useStageErrors(f: StageForm): Record<string, string | undefined> {
  const { t } = useTranslation('stage-lists');
  const { t: tc } = useTranslation();
  const rules = useRules();
  return {
    name: rules.text(2)(f.name),
    stage: f.stage === null ? tc('validation.pick') : undefined,
    linkRef: f.linkKind !== 'none' && f.linkRef === '' ? t('linkRequired') : undefined,
  };
}

/** The options of the «linked to» list: the document types (by code) or the platform's conditions. */
function useLinkOptions(kind: StageLinkKind, own?: { code: string; name: string }[]): { value: string; label: string }[] {
  const { i18n } = useTranslation();
  const documents = useProjectDocuments(!own);
  if (kind === 'document') return (own ?? documents.data ?? []).map((d) => ({ value: d.code, label: `${d.code} · ${d.name}` }));
  if (kind === 'condition') return STAGE_LIST_CONDITIONS.map((c) => ({ value: c.key, label: i18n.language === 'ar' ? c.ar : c.en }));
  return [];
}

/** The inputs: `error` gives the message of a field (after save was pressed), shown right under it. */
/** `documents`: the document types when the caller already has them (inside a project, from its own files list, so a person without the document-types page key still sees the choices). */
export function StageFields({ form, setForm, error, documents }: { form: StageForm; setForm: (f: StageForm) => void; error: (field: string) => string | undefined; documents?: { code: string; name: string }[] }) {
  const { t } = useTranslation('stage-lists');
  const stageName = useStageName();
  const options = useLinkOptions(form.linkKind, documents);
  return (
    <>
      <FormField label={`${t('itemName')} *`} error={error('name')}>{(p) => <Input {...p} placeholder={t('namePlaceholder')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}</FormField>
      <FormField label={`${t('stage')} *`} error={error('stage')}>{(p) => <Combobox {...p} label={t('stage')} value={form.stage === null ? '' : String(form.stage)} onChange={(v) => v !== null && setForm({ ...form, stage: Number(v) })} options={PROJECT_STAGES.map((s) => ({ value: String(s.number), label: stageName(s.number) }))} placeholder={t('stagePlaceholder')} />}</FormField>
      <FormField label={t('linkKind')} hint={t('linkHint')}>{(p) => <Combobox {...p} label={t('linkKind')} value={form.linkKind} onChange={(v) => v !== null && setForm({ ...form, linkKind: v as StageLinkKind, linkRef: '' })} options={STAGE_LINK_KINDS.map((k) => ({ value: k, label: t(`kindOption.${k}`) }))} />}</FormField>
      {form.linkKind !== 'none' && <FormField label={`${t(form.linkKind === 'document' ? 'documentLabel' : 'conditionLabel')} *`} error={error('linkRef')}>{(p) => <Combobox {...p} label={t('link')} value={form.linkRef} onChange={(v) => setForm({ ...form, linkRef: v ?? '' })} options={options} placeholder={t('linkPlaceholder')} />}</FormField>}
    </>
  );
}

function useStageForm(item: StageListDto | null, close: () => void) {
  const { t } = useTranslation('stage-lists');
  const save = useSaveStageItem();
  const [form, setForm] = useState<StageForm>({ stage: item?.stage ?? null, name: item?.name ?? '', linkKind: item?.linkKind ?? 'none', linkRef: item?.linkRef ?? '' });
  const guard = useSubmitGuard(useStageErrors(form));
  const submit = async () => {
    try {
      const body = { stage: form.stage as number, name: form.name.trim(), linkKind: form.linkKind, linkRef: form.linkKind === 'none' ? null : form.linkRef };
      await save.mutateAsync(item ? { id: item.id, ...body } : body);
      toast.success(t(item ? 'saved' : 'added'));
      close();
    } catch {
      /* shown inside the dialog */
    }
  };
  return { form, setForm, save, submit, guard };
}

export function StageDialog({ item, open, onOpenChange }: Props) {
  const { t } = useTranslation('stage-lists');
  const { t: tc } = useTranslation();
  const { form, setForm, save, submit, guard } = useStageForm(item, () => onOpenChange(false));
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={item ? t('edit') : t('new')}>
      <div className="flex flex-col gap-4">
        {save.isError && <Alert>{errorMessage(tc, save.error)}</Alert>}
        <StageFields form={form} setForm={setForm} error={guard.error} />
        <SaveBar onCancel={() => onOpenChange(false)} onSave={guard.run(submit)} disabled={save.isPending} />
      </div>
    </Dialog>
  );
}
