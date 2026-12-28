import { describe, expect, it } from 'vitest';
import { TicketFieldInvalidError } from '../errors/ticket.errors';
import type { FieldDefinition } from '../types/ticket.types';
import { fieldValuesOf } from './ticket-fields.rules';

const field = (id: string, kind: FieldDefinition['kind'], required = false): FieldDefinition => ({ id, kind, required, labelAr: id, labelEn: id, options: kind.includes('choice') ? [{ id: 'a', labelAr: 'أ', labelEn: 'A' }, { id: 'b', labelAr: 'ب', labelEn: 'B' }] : [] });

describe('custom field values (FR-295)', () => {
  it.each([
    ['text', 'x', 'x'.repeat(201)],
    ['choice', 'a', 'z'],
    ['multi_choice', ['a', 'b'], ['a', 'a']],
    ['number', 3, '3'],
    ['date', '2026-12-28', '2026-02-30'],
    ['yes_no', false, 'no'],
    ['link', 'https://x.test/a', 'javascript:alert(1)'],
    ['file', ['00000000-0000-4000-8000-000000000000'], ['x']],
  ] as const)('%s takes a good value and refuses a bad one', (kind, good, bad) => {
    const fields = [field('f', kind)];
    expect(fieldValuesOf(fields, [{ fieldId: 'f', value: good as never }])).toHaveLength(1);
    expect(() => fieldValuesOf(fields, [{ fieldId: 'f', value: bad as never }])).toThrow(TicketFieldInvalidError);
  });

  it('asks for every required field unless told not to, and refuses an unknown or repeated field', () => {
    const fields = [field('f', 'text', true)];
    expect(() => fieldValuesOf(fields, [])).toThrow(TicketFieldInvalidError);
    expect(() => fieldValuesOf(fields, [{ fieldId: 'f', value: '' }])).toThrow(TicketFieldInvalidError);
    expect(fieldValuesOf(fields, [], false)).toEqual([]);
    expect(() => fieldValuesOf(fields, [{ fieldId: 'g', value: 'x' }], false)).toThrow(TicketFieldInvalidError);
    expect(() => fieldValuesOf(fields, [{ fieldId: 'f', value: 'x' }, { fieldId: 'f', value: 'y' }])).toThrow(TicketFieldInvalidError);
  });

  it('keeps the labels of the chosen options', () => {
    expect(fieldValuesOf([field('f', 'choice')], [{ fieldId: 'f', value: 'b' }])[0]?.value).toEqual({ v: 'b', labels: [{ ar: 'ب', en: 'B' }] });
  });
});
