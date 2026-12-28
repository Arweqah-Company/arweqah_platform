import { CHOICE_FIELD_KINDS, MAX_FIELD_OPTIONS, MAX_TICKET_FIELDS, TICKET_FIELD_KINDS, TICKET_REQUESTER_KINDS, type TicketRequesterKind, type TicketTypeFieldInput } from '@arweqah-platform/shared';
import { ArrowUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { EditorBlock, EditorRow, FormField, Input, RowAction, Select } from '@/shared/ui';

/** A field being edited; `key` keeps its row stable while it has no id yet. */
export type FieldDraft = TicketTypeFieldInput & { key: string; used?: boolean };

const newKey = () => crypto.randomUUID().slice(0, 8);
const hasOptions = (f: FieldDraft) => CHOICE_FIELD_KINDS.includes(f.kind);
const emptyOption = () => ({ id: newKey(), labelAr: '', labelEn: '' });

/** A field is ready when both names, and the names of every option of a choice, are written. */
export const fieldComplete = (f: FieldDraft): boolean => !!f.labelAr.trim() && !!f.labelEn.trim() && (!hasOptions(f) || (f.options.length > 0 && f.options.every((o) => o.labelAr.trim() && o.labelEn.trim())));

function Options({ field, set }: { field: FieldDraft; set: (change: Partial<FieldDraft>) => void }) {
  const { t } = useTranslation('tickets');
  const patch = (id: string, change: object) => set({ options: field.options.map((o) => (o.id === id ? { ...o, ...change } : o)) });
  return (
    <EditorBlock title={t('setup.fields.options')} onAdd={field.options.length < MAX_FIELD_OPTIONS ? () => set({ options: [...field.options, emptyOption()] }) : undefined} addLabel={t('setup.fields.addOption')}>
      {field.options.map((o, i) => (
        <EditorRow key={o.id} onRemove={field.options.length > 1 ? () => set({ options: field.options.filter((x) => x.id !== o.id) }) : undefined} removeLabel={t('setup.fields.removeOption', { number: i + 1 })}>
          <FormField label={`${t('setup.fields.optionAr', { number: i + 1 })} *`}>{(p) => <Input {...p} maxLength={120} value={o.labelAr} onChange={(e) => patch(o.id, { labelAr: e.target.value })} />}</FormField>
          <FormField label={`${t('setup.fields.optionEn', { number: i + 1 })} *`}>{(p) => <Input {...p} dir="ltr" maxLength={120} value={o.labelEn} onChange={(e) => patch(o.id, { labelEn: e.target.value })} />}</FormField>
        </EditorRow>
      ))}
    </EditorBlock>
  );
}

function FieldRow({ field, number, set, onRemove, onUp }: { field: FieldDraft; number: number; set: (change: Partial<FieldDraft>) => void; onRemove: () => void; onUp?: () => void }) {
  const { t } = useTranslation('tickets');
  const changeKind = (kind: FieldDraft['kind']) => set({ kind, options: CHOICE_FIELD_KINDS.includes(kind) ? (field.options.length ? field.options : [emptyOption()]) : [] });
  return (
    <div className="flex flex-col gap-2">
      <EditorRow onRemove={onRemove} removeLabel={t('setup.fields.remove', { number })}>
        <FormField label={`${t('setup.fields.nameAr', { number })} *`}>{(p) => <Input {...p} maxLength={120} value={field.labelAr} onChange={(e) => set({ labelAr: e.target.value })} />}</FormField>
        <FormField label={`${t('setup.fields.nameEn', { number })} *`}>{(p) => <Input {...p} dir="ltr" maxLength={120} value={field.labelEn} onChange={(e) => set({ labelEn: e.target.value })} />}</FormField>
        <FormField label={t('setup.fields.kind', { number })} hint={field.used ? t('setup.fields.kindLocked') : undefined}>
          {(p) => (
            <Select {...p} aria-label={t('setup.fields.kind', { number })} disabled={field.used} value={field.kind} onChange={(e) => changeKind(e.target.value as FieldDraft['kind'])}>
              {TICKET_FIELD_KINDS.map((k) => <option key={k} value={k}>{t(`setup.fields.kinds.${k}`)}</option>)}
            </Select>
          )}
        </FormField>
      </EditorRow>
      <div className="flex items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-petrol-800" checked={field.required} onChange={(e) => set({ required: e.target.checked })} />{t('setup.fields.required')}</label>
        {onUp && <RowAction label={t('setup.fields.up', { number })} icon={ArrowUp} onClick={onUp} />}
      </div>
      {hasOptions(field) && <Options field={field} set={set} />}
    </div>
  );
}

/** The type's own fields, in the order the sender fills them (FR-295). */
export function TypeFieldsEditor({ fields, onChange }: { fields: FieldDraft[]; onChange: (fields: FieldDraft[]) => void }) {
  const { t } = useTranslation('tickets');
  const add = () => onChange([...fields, { key: newKey(), labelAr: '', labelEn: '', kind: 'text', required: false, options: [] }]);
  const up = (i: number) => onChange(fields.map((f, at) => (at === i - 1 ? (fields[i] as FieldDraft) : at === i ? (fields[i - 1] as FieldDraft) : f)));
  return (
    <EditorBlock title={t('setup.fields.title')} hint={t('setup.fields.hint')} onAdd={fields.length < MAX_TICKET_FIELDS ? add : undefined} addLabel={t('setup.fields.add')}>
      {fields.map((f, i) => <FieldRow key={f.key} field={f} number={i + 1} set={(change) => onChange(fields.map((x) => (x.key === f.key ? { ...x, ...change } : x)))} onRemove={() => onChange(fields.filter((x) => x.key !== f.key))} onUp={i ? () => up(i) : undefined} />)}
    </EditorBlock>
  );
}

/** Whose name a ticket of this type may be raised in (FR-296); a personal type is the person's only. */
export function RequesterKindsField({ value, personal, onChange }: { value: TicketRequesterKind[]; personal: boolean; onChange: (value: TicketRequesterKind[]) => void }) {
  const { t } = useTranslation('tickets');
  const chosen = personal ? (['person'] as TicketRequesterKind[]) : value;
  const toggle = (kind: TicketRequesterKind) => onChange(chosen.includes(kind) ? chosen.filter((k) => k !== kind) : [...chosen, kind]);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium">{t('setup.requesters.title')} <span className="text-danger-text">*</span></legend>
      <div className="flex flex-wrap gap-4">
        {TICKET_REQUESTER_KINDS.map((k) => <label key={k} className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-petrol-800" checked={chosen.includes(k)} disabled={personal} onChange={() => toggle(k)} />{t(`setup.requesters.${k}`)}</label>)}
      </div>
      {!chosen.length && <p role="alert" className="text-xs text-danger-text">{t('setup.requesters.none')}</p>}
    </fieldset>
  );
}
