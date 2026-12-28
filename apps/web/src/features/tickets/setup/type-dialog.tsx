import type { TicketRequesterKind, TicketTypeDto, TicketTypeInput } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { listNames } from '@/shared/lib/list-names';
import { useLiveError, useRules } from '@/shared/lib/live-validation';
import { Alert, Button, Dialog, FormField, Input, MultiCombobox, RichTextEditor, Textarea } from '@/shared/ui';
import { useAssignees, useSaveType } from '../api';
import { useAutoEnglish } from '@/shared/lib/use-auto-english';
import { fieldComplete, RequesterKindsField, TypeFieldsEditor, type FieldDraft } from './type-fields-editor';

interface Form {
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  instructionsAr: string;
  instructionsEn: string;
  handlers: { id: string; name: string }[];
  dueDays: string;
  isPersonal: boolean;
  isActive: boolean;
  requesterKinds: TicketRequesterKind[];
  fields: FieldDraft[];
}

const EMPTY: Form = { nameAr: '', nameEn: '', descriptionAr: '', descriptionEn: '', instructionsAr: '', instructionsEn: '', handlers: [], dueDays: '', isPersonal: false, isActive: true, requesterKinds: ['person'], fields: [] };
const text = (value: string | null): string => value ?? '';

const fromType = (t: TicketTypeDto | null): Form =>
  t
    ? { nameAr: t.nameAr, nameEn: t.nameEn, descriptionAr: text(t.descriptionAr), descriptionEn: text(t.descriptionEn), instructionsAr: text(t.instructionsAr), instructionsEn: text(t.instructionsEn), handlers: t.handlers, dueDays: t.dueDays === null ? '' : String(t.dueDays), isPersonal: t.isPersonal, isActive: t.isActive, requesterKinds: t.requesterKinds, fields: t.fields.map((f) => ({ ...f, key: f.id })) }
    : EMPTY;

const toInput = (f: Form): TicketTypeInput => ({
  nameAr: f.nameAr.trim(),
  nameEn: f.nameEn.trim(),
  descriptionAr: f.descriptionAr.trim() || null,
  descriptionEn: f.descriptionEn.trim() || null,
  instructionsAr: f.instructionsAr || null,
  instructionsEn: f.instructionsEn || null,
  handlerUserIds: f.handlers.map((h) => h.id),
  dueDays: f.dueDays ? Number(f.dueDays) : null,
  isPersonal: f.isPersonal,
  isActive: f.isActive,
  requesterKinds: f.isPersonal ? ['person'] : f.requesterKinds,
  fields: f.fields.map(({ key: _key, used: _used, ...field }) => ({ ...field, labelAr: field.labelAr.trim(), labelEn: field.labelEn.trim() })),
});

function HandlersField({ deskId, value, onChange, error }: { deskId: string; value: Form['handlers']; onChange: (v: Form['handlers']) => void; error?: string }) {
  const { t, i18n } = useTranslation('tickets');
  const found = useAssignees(deskId, '').data ?? [];
  const options = [...value.filter((v) => !found.some((p) => p.id === v.id)), ...found].map((p) => ({ value: p.id, label: p.name }));
  const names = value.map((v) => options.find((o) => o.value === v.id)?.label ?? v.name);
  return (
    <FormField label={t('setup.type.handlers')} hint={t('setup.type.handlersHint')} error={error}>
      {(p) => (
        <>
          <MultiCombobox id={p.id} label={t('setup.type.handlers')} values={value.map((v) => v.id)} options={options} onChange={(ids) => onChange(ids.map((id) => ({ id, name: options.find((o) => o.value === id)?.label ?? '' })))} />
          {names.length > 0 && <p className="mt-1 text-xs text-muted">{listNames(names, i18n.language)}</p>}
        </>
      )}
    </FormField>
  );
}

/** What the sender must put in a ticket of this type, one formatted text per language. */
function InstructionsFields({ form, set }: { form: Form; set: (change: Partial<Form>) => void }) {
  const { t } = useTranslation('tickets');
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField label={t('setup.type.instructionsAr')} hint={t('setup.type.instructionsHint')}>{(p) => <RichTextEditor id={p.id} lang="ar" label={t('setup.type.instructionsAr')} value={form.instructionsAr} onChange={(instructionsAr) => set({ instructionsAr })} />}</FormField>
      <FormField label={t('setup.type.instructionsEn')}>{(p) => <RichTextEditor id={p.id} lang="en" label={t('setup.type.instructionsEn')} value={form.instructionsEn} onChange={(instructionsEn) => set({ instructionsEn })} />}</FormField>
    </div>
  );
}

function TypeFields({ deskId, form, set }: { deskId: string; form: Form; set: (change: Partial<Form>) => void }) {
  const { t } = useTranslation('tickets');
  const rules = useRules();
  const nameAr = useLiveError(form.nameAr, rules.text(2));
  const nameEn = useLiveError(form.nameEn, rules.text(2));
  useAutoEnglish(form.nameAr, form.nameEn, (nameEn) => set({ nameEn }));
  useAutoEnglish(form.descriptionAr, form.descriptionEn, (descriptionEn) => set({ descriptionEn }));
  const handlers = useLiveError(form.handlers, (v: Form['handlers']) => (form.isPersonal && v.length !== 1 ? t('setup.type.personalOneHandler') : undefined));
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label={`${t('setup.type.nameAr')} *`} error={nameAr.error}>{(p) => <Input {...p} onBlur={nameAr.onBlur} value={form.nameAr} onChange={(e) => set({ nameAr: e.target.value })} />}</FormField>
        <FormField label={`${t('setup.type.nameEn')} *`} error={nameEn.error}>{(p) => <Input {...p} dir="ltr" onBlur={nameEn.onBlur} value={form.nameEn} onChange={(e) => set({ nameEn: e.target.value })} />}</FormField>
        <FormField label={t('setup.type.descriptionAr')}>{(p) => <Textarea {...p} rows={2} maxLength={300} value={form.descriptionAr} onChange={(e) => set({ descriptionAr: e.target.value })} />}</FormField>
        <FormField label={t('setup.type.descriptionEn')}>{(p) => <Textarea {...p} dir="ltr" rows={2} maxLength={300} value={form.descriptionEn} onChange={(e) => set({ descriptionEn: e.target.value })} />}</FormField>
      </div>
      <InstructionsFields form={form} set={set} />
      <HandlersField deskId={deskId} value={form.handlers} onChange={(h) => set({ handlers: h })} error={handlers.error} />
      <FormField label={t('setup.type.dueDays')} hint={t('setup.type.dueDaysHint')}>{(p) => <Input {...p} type="number" dir="ltr" min={1} max={60} value={form.dueDays} onChange={(e) => set({ dueDays: e.target.value })} />}</FormField>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-petrol-800" checked={form.isPersonal} onChange={(e) => set({ isPersonal: e.target.checked })} />{t('setup.type.personal')}</label>
      <RequesterKindsField value={form.requesterKinds} personal={form.isPersonal} onChange={(requesterKinds) => set({ requesterKinds })} />
      <TypeFieldsEditor fields={form.fields} onChange={(fields) => set({ fields })} />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-petrol-800" checked={form.isActive} onChange={(e) => set({ isActive: e.target.checked })} />{t('setup.type.active')}</label>
    </>
  );
}

const complete = (f: Form) => f.nameAr.trim().length >= 2 && f.nameEn.trim().length >= 2 && !(f.isPersonal && f.handlers.length !== 1) && (f.isPersonal || f.requesterKinds.length > 0) && f.fields.every(fieldComplete);

/** Adds or edits a type of ticket. The fields live in their own component so "touched" starts fresh at every opening. */
export function TypeDialog({ deskId, type, onClose }: { deskId: string; type: TicketTypeDto | null; onClose: () => void }) {
  const { t } = useTranslation('tickets');
  const { t: tc } = useTranslation();
  const save = useSaveType(deskId);
  const [form, setForm] = useState<Form>(() => fromType(type));
  const submit = async () => {
    try {
      await save.mutateAsync({ typeId: type?.id, values: toInput(form) });
      toast.success(t('setup.type.saved'));
      onClose();
    } catch {
      /* shown in the dialog */
    }
  };
  return (
    <Dialog wide open onOpenChange={(open) => !open && onClose()} title={type ? t('setup.type.editTitle') : t('setup.type.newTitle')} description={t('setup.type.description')}>
      <div className="flex flex-col gap-4">
        {save.isError && <Alert>{errorMessage(tc, save.error)}</Alert>}
        <TypeFields deskId={deskId} form={form} set={(change) => setForm((f) => ({ ...f, ...change }))} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
          <Button disabled={save.isPending || !complete(form)} onClick={() => void submit()}>{tc('actions.save')}</Button>
        </div>
      </div>
    </Dialog>
  );
}
