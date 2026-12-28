import type { CatalogTypeDto, CreateTicketInput, FileDto, TicketCatalogDto, TicketRequesterKind, TicketTypeFieldDto } from '@arweqah-platform/shared';
import type { Draft, FieldInput } from './use-new-ticket';

const LINK = /^https?:\/\/\S+$/i;
const isEmpty = (v: FieldInput | undefined) => v === undefined || v === '' || (Array.isArray(v) && v.length === 0);

/** The message key of what is wrong with one custom field, if anything. */
export function fieldProblem(field: TicketTypeFieldDto, value: FieldInput | undefined): string | undefined {
  if (isEmpty(value)) return field.required ? 'details.fieldRequired' : undefined;
  return field.kind === 'link' && !LINK.test(value as string) ? 'details.linkInvalid' : undefined;
}

/** The kind of requester in use: the one chosen, else the type's first. */
export const requesterKindOf = (type: CatalogTypeDto, draft: Draft): TicketRequesterKind => draft.requesterKind || (type.requesterKinds[0] ?? 'person');

/** The units or projects the chosen kind offers; a unit is preselected (the sender's own), a project is chosen. */
export function requesterChoice(type: CatalogTypeDto, draft: Draft, requesters: TicketCatalogDto['requesters']) {
  const kind = requesterKindOf(type, draft);
  const id = draft.requesterId || (kind === 'unit' ? (requesters.units[0]?.id ?? '') : '');
  return { kind, id, missing: kind !== 'person' && !id };
}

export function draftComplete(type: CatalogTypeDto, draft: Draft, requesters: TicketCatalogDto['requesters']): boolean {
  if (draft.urgent && !draft.urgentReason.trim()) return false;
  if (requesterChoice(type, draft, requesters).missing) return false;
  return type.fields.every((f) => !fieldProblem(f, draft.values[f.id]));
}

function toValue(field: TicketTypeFieldDto, value: FieldInput): string | number | boolean | string[] {
  if (field.kind === 'number') return Number(value);
  if (field.kind === 'file') return (value as FileDto[]).map((f) => f.id);
  return value as string | boolean | string[];
}

/** The parts of the request that come from the type: urgency reason, whose name, and the custom fields. */
export function typeInput(type: CatalogTypeDto, draft: Draft, requesters: TicketCatalogDto['requesters']): Pick<CreateTicketInput, 'urgentReason' | 'requesterKind' | 'requesterUnitId' | 'requesterProjectId' | 'fieldValues'> {
  const { kind, id } = requesterChoice(type, draft, requesters);
  return {
    urgentReason: draft.urgent ? draft.urgentReason.trim() : undefined,
    requesterKind: kind,
    requesterUnitId: kind === 'unit' ? id : undefined,
    requesterProjectId: kind === 'project' ? id : undefined,
    fieldValues: type.fields.flatMap((f) => {
      const value = draft.values[f.id];
      return isEmpty(value) ? [] : [{ fieldId: f.id, value: toValue(f, value as FieldInput) }];
    }),
  };
}
