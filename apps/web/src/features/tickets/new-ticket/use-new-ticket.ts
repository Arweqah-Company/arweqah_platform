import { addWorkingDays, type CatalogDeskDto, type CatalogTypeDto, type FileDto, type TicketCatalogDto, type TicketRequesterKind } from '@arweqah-platform/shared';
import { useState } from 'react';

export interface Draft {
  title: string;
  details: string;
  urgent: boolean;
  /** Empty until chosen or suggested. */
  neededBy: string;
  files: FileDto[];
  urgentReason: string;
  /** Empty until chosen: the type's first kind is then used. */
  requesterKind: TicketRequesterKind | '';
  /** The unit or project chosen for that kind. */
  requesterId: string;
  /** Custom field values by field id (file fields hold their files). */
  values: Record<string, FieldInput>;
}

export type FieldInput = string | boolean | string[] | FileDto[];

export const EMPTY_DRAFT: Draft = { title: '', details: '', urgent: false, neededBy: '', files: [], urgentReason: '', requesterKind: '', requesterId: '', values: {} };

export interface Choice {
  desk: CatalogDeskDto;
  type: CatalogTypeDto;
}

/** The suggested date (today plus the type's usual duration, in working days) and the earliest one the desk accepts. */
export function datesFor(choice: Choice, today: string): { suggested: string; earliest: string } {
  return { suggested: addWorkingDays(today, choice.type.dueDays), earliest: addWorkingDays(today, choice.desk.minLeadDays) };
}

/** The two steps of "new ticket": pick the department and type, then fill in the ticket. Changing the type keeps what was typed. */
export function useNewTicket(catalog: TicketCatalogDto | undefined) {
  const [choice, setChoice] = useState<Choice | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);

  const choose = (next: Choice) => {
    setChoice(next);
    // The fields and the names a ticket may be raised in belong to the type.
    if (choice && next.type.id !== choice.type.id) setDraft((d) => ({ ...d, values: {}, requesterKind: '', requesterId: '' }));
    // A date the person did not pick follows the type; one they picked stays.
    setDraft((d) => ({ ...d, neededBy: d.neededBy && choice && d.neededBy !== datesFor(choice, catalog?.today ?? '').suggested ? d.neededBy : datesFor(next, catalog?.today ?? '').suggested }));
  };
  const patch = (change: Partial<Draft>) => setDraft((d) => ({ ...d, ...change }));
  const reset = () => {
    setChoice(null);
    setDraft(EMPTY_DRAFT);
  };
  return { choice, draft, choose, patch, back: () => setChoice(null), reset };
}
