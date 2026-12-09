import { PROJECT_DOCUMENT_SECTIONS, type ProjectDocumentDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useRules } from '@/shared/lib/live-validation';
import { useSubmitGuard } from '@/shared/lib/use-submit-guard';
import { Alert, Combobox, Dialog, FormField, Input, SaveBar, Textarea } from '@/shared/ui';
import { useSaveProjectDocument } from './api';
import { useSectionName } from './document-list';

interface Props {
  document: ProjectDocumentDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type FormState = ReturnType<typeof useDocumentForm>;

/** The inputs: each message sits under its own field once save was pressed. */
function DocumentFields({ form, setForm, editing, guard }: Pick<FormState, 'form' | 'setForm' | 'guard'> & { editing: boolean }) {
  const { t } = useTranslation('project-documents');
  const sectionName = useSectionName();
  return (
    <>
      {editing ? (
        <p className="text-sm text-muted">{sectionName(form.mainSection as number)}</p>
      ) : (
        <FormField label={`${t('section')} *`} error={guard.error('section')}>{(p) => <Combobox {...p} label={t('section')} value={form.mainSection === null ? '' : String(form.mainSection)} onChange={(v) => v !== null && setForm({ ...form, mainSection: Number(v) })} options={PROJECT_DOCUMENT_SECTIONS.map((s) => ({ value: String(s.number), label: sectionName(s.number) }))} placeholder={t('sectionPlaceholder')} />}</FormField>
      )}
      <FormField label={`${t('name')} *`} error={guard.error('name')}>{(p) => <Input {...p} placeholder={t('namePlaceholder')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}</FormField>
      <FormField label={t('description')}>{(p) => <Textarea {...p} rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />}</FormField>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-petrol-800" checked={form.required} onChange={(e) => setForm({ ...form, required: e.target.checked })} />{t('requiredLabel')}</label>
    </>
  );
}

function useDocumentForm(document: ProjectDocumentDto | null, close: () => void) {
  const { t } = useTranslation('project-documents');
  const rules = useRules();
  const { t: tc } = useTranslation();
  const save = useSaveProjectDocument();
  const [form, setForm] = useState({ mainSection: document?.mainSection ?? (0 as number | null), name: document?.name ?? '', description: document?.description ?? '', required: document?.required ?? false });
  const guard = useSubmitGuard({ name: rules.text(2)(form.name), section: form.mainSection === null ? tc('validation.pick') : undefined });
  const submit = async () => {
    try {
      const body = { name: form.name.trim(), description: form.description.trim(), required: form.required };
      const saved = await save.mutateAsync(document ? { id: document.id, ...body } : { mainSection: form.mainSection as number, ...body });
      toast.success(document ? t('saved') : t('added', { code: saved.code }));
      close();
    } catch {
      /* shown inside the dialog */
    }
  };
  return { form, setForm, save, submit, guard };
}

export function DocumentDialog({ document, open, onOpenChange }: Props) {
  const { t } = useTranslation('project-documents');
  const { t: tc } = useTranslation();
  const { form, setForm, save, submit, guard } = useDocumentForm(document, () => onOpenChange(false));
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={document ? t('edit') : t('new')}>
      <div className="flex flex-col gap-4">
        {save.isError && <Alert>{errorMessage(tc, save.error)}</Alert>}
        <DocumentFields form={form} setForm={setForm} editing={!!document} guard={guard} />
        {!document && <Alert tone="info">{t('codeHint')}</Alert>}
        <SaveBar onCancel={() => onOpenChange(false)} onSave={guard.run(submit)} disabled={save.isPending} />
      </div>
    </Dialog>
  );
}
