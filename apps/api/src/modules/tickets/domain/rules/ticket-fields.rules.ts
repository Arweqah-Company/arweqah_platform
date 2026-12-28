import type { TicketFieldValueInput } from '@arweqah-platform/shared';
import { TicketFieldInvalidError } from '../errors/ticket.errors';
import type { FieldDefinition, StoredFieldValue } from '../types/ticket.types';

const SHORT_TEXT = 200;
const MAX_FIELD_FILES = 5;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

type Raw = TicketFieldValueInput['value'];
type Check = (field: FieldDefinition, raw: Raw) => boolean;

const isText = (max: number) => (_f: FieldDefinition, raw: Raw) => typeof raw === 'string' && raw.length <= max;
const inOptions = (field: FieldDefinition, id: unknown): boolean => field.options.some((o) => o.id === id);
const isList = (raw: Raw): raw is string[] => Array.isArray(raw) && new Set(raw).size === raw.length;

/** What a value of each kind must look like. */
const CHECKS: Record<FieldDefinition['kind'], Check> = {
  text: isText(SHORT_TEXT),
  long_text: isText(5000),
  choice: (f, raw) => typeof raw === 'string' && inOptions(f, raw),
  multi_choice: (f, raw) => isList(raw) && raw.every((id) => inOptions(f, id)),
  number: (_f, raw) => typeof raw === 'number' && Number.isFinite(raw),
  date: (_f, raw) => typeof raw === 'string' && ISO_DATE.test(raw) && !Number.isNaN(Date.parse(raw)) && new Date(raw).toISOString().startsWith(raw),
  yes_no: (_f, raw) => typeof raw === 'boolean',
  file: (_f, raw) => isList(raw) && raw.length <= MAX_FIELD_FILES && raw.every((id) => UUID.test(id)),
  link: (_f, raw) => typeof raw === 'string' && raw.length <= 2000 && /^https?:\/\/\S+$/i.test(raw),
};

const isEmpty = (raw: Raw | undefined): boolean => raw === undefined || raw === '' || (Array.isArray(raw) && raw.length === 0);

/** The label of each chosen option, kept with the value so it still reads after the option is renamed or removed. */
function chosenLabels(field: FieldDefinition, raw: Raw): StoredFieldValue['labels'] {
  if (field.kind !== 'choice' && field.kind !== 'multi_choice') return undefined;
  const ids = Array.isArray(raw) ? raw : [raw];
  return field.options.filter((o) => ids.includes(o.id)).map((o) => ({ ar: o.labelAr, en: o.labelEn }));
}

/** The stored form of one given value; null when the field is left empty (refused when it is required). */
function storedValue(field: FieldDefinition, raw: Raw | undefined, requireAll: boolean): StoredFieldValue | null {
  if (raw === undefined || isEmpty(raw)) {
    if (field.required && requireAll) throw new TicketFieldInvalidError(field.id);
    return null;
  }
  if (!CHECKS[field.kind](field, raw)) throw new TicketFieldInvalidError(field.id);
  const labels = chosenLabels(field, raw);
  return { v: raw, ...(labels && { labels }) };
}

/**
 * The values to store for a ticket of a type with these fields (FR-295): every value belongs to a field of the type, matches its kind,
 * and every required field is filled (`requireAll` is off only for a problem report, which fills none).
 */
export function fieldValuesOf(fields: readonly FieldDefinition[], input: readonly TicketFieldValueInput[], requireAll = true): { field: FieldDefinition; value: StoredFieldValue }[] {
  const given = new Map(input.map((v) => [v.fieldId, v.value]));
  if (given.size !== input.length || [...given.keys()].some((id) => !fields.some((f) => f.id === id))) throw new TicketFieldInvalidError(null);
  const filled: { field: FieldDefinition; value: StoredFieldValue }[] = [];
  for (const field of fields) {
    const value = storedValue(field, given.get(field.id), requireAll);
    if (value) filled.push({ field, value });
  }
  return filled;
}
