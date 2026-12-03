import { PROJECT_DOCUMENT_SECTIONS, type ProjectDocumentDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useLiveError, useRules } from '@/shared/lib/live-validation';
import { Alert, Button, Combobox, Dialog, FormField, Input } from '@/shared/ui';
import { useSaveProjectDocument } from './api';
import { useSectionName } from './document-list';

interface Props {
  document: ProjectDocumentDto | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const isValid = (f: { name: string; mainSection: number | null }) => f.name.trim().length >= 2 && f.mainSection !== null;

type FormState = ReturnType<typeof useDocumentForm>;

/** The inputs sit in their own component so that "touched" starts fresh every time the dialog opens. */
function DocumentFields({ form, setForm, editing }: Pick<FormState, 'form' | 'setForm'> & { editing: boolean }) {
  const { t } = useTranslation('project-documents');
  const rules = useRules();
  const sectionName = useSectionName();
  const name = useLiveError(form.name, rules.text(2));
  return (
    <>
      {editing ? (
        <p className="text-sm text-muted">{sectionName(form.mainSection as number)}</p>
      ) : (
        <FormField label={`${t('section')} *`}>{(p) => <Combobox {...p} label={t('section')} value={form.mainSection === null ? '' : String(form.mainSection)} onChange={(v) => v !== null && setForm({ ...form, mainSection: Number(v) })} options={PROJECT_DOCUMENT_SECTIONS.map((s) => ({ value: String(s.number), label: sectionName(s.number) }))} placeholder={t('sectionPlaceholder')} />}</FormField>
      )}
      <FormField label={`${t('name')} *`} error={name.error}>{(p) => <Input {...p} placeholder={t('namePlaceholder')} onBlur={name.onBlur} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}</FormField>
      <FormField label={t('description')}>{(p) => <Input {...p} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />}</FormField>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-petrol-800" checked={form.required} onChange={(e) => setForm({ ...form, required: e.target.checked })} />{t('requiredLabel')}</label>
    </>
  );
}

function useDocumentForm(document: ProjectDocumentDto | null, close: () => void) {
  const { t } = useTranslation('project-documents');
  const save = useSaveProjectDocument();
  const [form, setForm] = useState({ mainSection: document?.mainSection ?? (null as number | null), name: document?.name ?? '', description: document?.description ?? '', required: document?.required ?? false });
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
  return { form, setForm, save, submit, valid: isValid(form) };
}

export function DocumentDialog({ document, open, onOpenChange }: Props) {
  const { t } = useTranslation('project-documents');
  const { t: tc } = useTranslation();
  const { form, setForm, save, submit, valid } = useDocumentForm(document, () => onOpenChange(false));
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={document ? t('edit') : t('new')}>
      <div className="flex flex-col gap-4">
        {save.isError && <Alert>{errorMessage(tc, save.error)}</Alert>}
        {!document && <Alert tone="info">{t('codeHint')}</Alert>}
        <DocumentFields form={form} setForm={setForm} editing={!!document} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>{tc('actions.cancel')}</Button>
          <Button disabled={!valid || save.isPending} onClick={() => void submit()}>{tc('actions.save')}</Button>
        </div>
      </div>
    </Dialog>
  );
}
