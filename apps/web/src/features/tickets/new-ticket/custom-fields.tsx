import { MAX_TICKET_FILES, type FileDto, type TicketCatalogDto, type TicketTypeFieldDto, type CatalogTypeDto, type TicketRequesterKind } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { DateInput, FileAttachments, FormField, Input, MultiCombobox, Select, Textarea } from '@/shared/ui';
import { fieldProblem, requesterChoice } from './draft-input';
import type { Draft, FieldInput } from './use-new-ticket';

interface ControlProps {
  field: TicketTypeFieldDto;
  value: FieldInput | undefined;
  onChange: (value: FieldInput) => void;
  id: string;
  label: string;
  'aria-invalid': boolean;
  'aria-describedby'?: string;
}

function ChoiceControl({ field, value, onChange, label, ...p }: ControlProps) {
  const { t, i18n } = useTranslation('tickets');
  const ar = i18n.language === 'ar';
  const options = field.options.map((o) => ({ value: o.id, label: ar ? o.labelAr : o.labelEn }));
  if (field.kind === 'multi_choice') return <MultiCombobox id={p.id} label={label} values={(value as string[] | undefined) ?? []} options={options} onChange={onChange} />;
  const choices = field.kind === 'yes_no' ? [{ value: 'true', label: t('details.yes') }, { value: 'false', label: t('details.no') }] : options;
  return (
    <Select {...p} aria-label={label} value={value === undefined ? '' : String(value)} onChange={(e) => onChange(field.kind === 'yes_no' && e.target.value ? e.target.value === 'true' : e.target.value)}>
      <option value="">{t('details.choose')}</option>
      {choices.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </Select>
  );
}

function TypedControl({ field, value, onChange, label: _label, ...p }: ControlProps) {
  const text = (value as string | undefined) ?? '';
  if (field.kind === 'long_text') return <Textarea {...p} rows={3} maxLength={5000} value={text} onChange={(e) => onChange(e.target.value)} />;
  if (field.kind === 'date') return <DateInput {...p} value={text} onChange={(e) => onChange(e.target.value)} />;
  if (field.kind === 'number') return <Input {...p} type="number" dir="ltr" value={text} onChange={(e) => onChange(e.target.value)} />;
  return <Input {...p} dir={field.kind === 'link' ? 'ltr' : undefined} maxLength={field.kind === 'link' ? 2000 : 200} value={text} onChange={(e) => onChange(e.target.value)} />;
}

const CHOOSING = ['choice', 'multi_choice', 'yes_no'];

function FileField({ name, required, value, error, onChange }: { name: string; required: boolean; value: FieldInput | undefined; error?: string; onChange: (value: FieldInput) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">{name} {required && <span className="text-danger-text">*</span>}</span>
      <FileAttachments compact files={(value as FileDto[] | undefined) ?? []} onChange={onChange} max={Math.min(5, MAX_TICKET_FILES)} label={name} />
      {error && <p role="alert" className="text-xs text-danger-text">{error}</p>}
    </div>
  );
}

function CustomField({ field, value, onChange, tried }: { field: TicketTypeFieldDto; value: FieldInput | undefined; onChange: (value: FieldInput) => void; tried: boolean }) {
  const { t, i18n } = useTranslation('tickets');
  const name = i18n.language === 'ar' ? field.labelAr : field.labelEn;
  const label = field.required ? `${name} *` : name;
  const problem = fieldProblem(field, value);
  const error = problem && (tried || problem === 'details.linkInvalid') ? t(problem) : undefined;
  if (field.kind === 'file') return <FileField name={name} required={field.required} value={value} error={error} onChange={onChange} />;
  const Control = CHOOSING.includes(field.kind) ? ChoiceControl : TypedControl;
  return <FormField label={label} error={error}>{(p) => <Control {...p} field={field} label={name} value={value} onChange={onChange} />}</FormField>;
}

/** The fields the type asks for (FR-295). */
export function CustomFields({ type, draft, tried, onPatch }: { type: CatalogTypeDto; draft: Draft; tried: boolean; onPatch: (change: Partial<Draft>) => void }) {
  return type.fields.map((f) => <CustomField key={f.id} field={f} tried={tried} value={draft.values[f.id]} onChange={(value) => onPatch({ values: { ...draft.values, [f.id]: value } })} />);
}

/** Whose name the ticket is raised in (FR-296): shown when the type allows more than the person. */
export function RequesterFields({ type, draft, requesters, tried, onPatch }: { type: CatalogTypeDto; draft: Draft; requesters: TicketCatalogDto['requesters']; tried: boolean; onPatch: (change: Partial<Draft>) => void }) {
  const { t, i18n } = useTranslation('tickets');
  const ar = i18n.language === 'ar';
  const { kind, id, missing } = requesterChoice(type, draft, requesters);
  if (type.requesterKinds.length === 1 && kind === 'person') return null;
  const options = kind === 'unit' ? requesters.units.map((u) => ({ id: u.id, name: ar ? u.nameAr : u.nameEn })) : requesters.projects;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField label={t('details.raisedAs')}>
        {(p) =>
          type.requesterKinds.length > 1 ? (
            <Select {...p} aria-label={t('details.raisedAs')} value={kind} onChange={(e) => onPatch({ requesterKind: e.target.value as TicketRequesterKind, requesterId: '' })}>
              {type.requesterKinds.map((k) => <option key={k} value={k}>{t(`details.requester.${k}`)}</option>)}
            </Select>
          ) : (
            <p id={p.id} className="text-sm text-muted">{t('details.raisedAsOnly', { name: t(`details.requester.${kind}`) })}</p>
          )
        }
      </FormField>
      {kind !== 'person' && (
        <FormField label={`${t(kind === 'unit' ? 'details.requesterUnit' : 'details.requesterProject')} *`} error={tried && missing ? t('details.requesterMissing') : undefined}>
          {(p) => (
            <Select {...p} searchable aria-label={t(kind === 'unit' ? 'details.requesterUnit' : 'details.requesterProject')} value={id} onChange={(e) => onPatch({ requesterId: e.target.value })}>
              <option value="">{t('details.choose')}</option>
              {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </Select>
          )}
        </FormField>
      )}
    </div>
  );
}
