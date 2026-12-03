import { PROJECT_STAGES, STAGE_LINK_KINDS, STAGE_LIST_CONDITIONS, type StageLinkKind, type StageListDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useProjectDocuments } from '@/features/project-documents';
import { errorMessage } from '@/shared/lib/error-message';
import { useLiveError, useRules } from '@/shared/lib/live-validation';
import { Alert, Button, Combobox, Dialog, FormField, Input } from '@/shared/ui';
import { useSaveStageItem } from './api';
import { useStageName } from './stage-list';

interface Props {
  item: StageListDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface Form { stage: number | null; name: string; linkKind: StageLinkKind; linkRef: string }

const isValid = (f: Form) => f.stage !== null && f.name.trim().length >= 2 && (f.linkKind === 'none' || f.linkRef !== '');

/** The options of the «linked to» list: the document types (by code) or the platform's conditions. */
function useLinkOptions(kind: StageLinkKind): { value: string; label: string }[] {
  const { i18n } = useTranslation();
  const documents = useProjectDocuments();
  if (kind === 'document') return (documents.data ?? []).map((d) => ({ value: d.code, label: `${d.code} ${d.name}` }));
  if (kind === 'condition') return STAGE_LIST_CONDITIONS.map((c) => ({ value: c.key, label: i18n.language === 'ar' ? c.ar : c.en }));
  return [];
}

/** The inputs sit in their own component so that "touched" starts fresh every time the dialog opens. */
function StageFields({ form, setForm }: { form: Form; setForm: (f: Form) => void }) {
  const { t } = useTranslation('stage-lists');
  const rules = useRules();
  const stageName = useStageName();
  const name = useLiveError(form.name, rules.text(2));
  const options = useLinkOptions(form.linkKind);
  return (
    <>
      <FormField label={`${t('stage')} *`}>{(p) => <Combobox {...p} label={t('stage')} value={form.stage === null ? '' : String(form.stage)} onChange={(v) => v !== null && setForm({ ...form, stage: Number(v) })} options={PROJECT_STAGES.map((s) => ({ value: String(s.number), label: stageName(s.number) }))} placeholder={t('stagePlaceholder')} />}</FormField>
      <FormField label={`${t('name')} *`} error={name.error}>{(p) => <Input {...p} placeholder={t('namePlaceholder')} onBlur={name.onBlur} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}</FormField>
      <FormField label={t('linkKind')} hint={t('linkHint')}>{(p) => <Combobox {...p} label={t('linkKind')} value={form.linkKind} onChange={(v) => v !== null && setForm({ ...form, linkKind: v as StageLinkKind, linkRef: '' })} options={STAGE_LINK_KINDS.map((k) => ({ value: k, label: t(`kind.${k}`) }))} />}</FormField>
      {form.linkKind !== 'none' && <FormField label={`${t(form.linkKind === 'document' ? 'documentLabel' : 'conditionLabel')} *`}>{(p) => <Combobox {...p} label={t('link')} value={form.linkRef} onChange={(v) => setForm({ ...form, linkRef: v ?? '' })} options={options} placeholder={t('linkPlaceholder')} />}</FormField>}
    </>
  );
}

function useStageForm(item: StageListDto | null, close: () => void) {
  const { t } = useTranslation('stage-lists');
  const save = useSaveStageItem();
  const [form, setForm] = useState<Form>({ stage: item?.stage ?? null, name: item?.name ?? '', linkKind: item?.linkKind ?? 'none', linkRef: item?.linkRef ?? '' });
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
  return { form, setForm, save, submit, valid: isValid(form) };
}

export function StageDialog({ item, open, onOpenChange }: Props) {
  const { t } = useTranslation('stage-lists');
  const { t: tc } = useTranslation();
  const { form, setForm, save, submit, valid } = useStageForm(item, () => onOpenChange(false));
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={item ? t('edit') : t('new')}>
      <div className="flex flex-col gap-4">
        {save.isError && <Alert>{errorMessage(tc, save.error)}</Alert>}
        <StageFields form={form} setForm={setForm} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>{tc('actions.cancel')}</Button>
          <Button disabled={!valid || save.isPending} onClick={() => void submit()}>{tc('actions.save')}</Button>
        </div>
      </div>
    </Dialog>
  );
}
