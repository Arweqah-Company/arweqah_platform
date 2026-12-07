import type { RecordDetailDto, RecordInput, WritableRecordType } from '@arweqah-platform/shared';

/** One flat form for every kind; `inputOf` picks the fields of the chosen kind. */
export interface RecordForm {
  type: WritableRecordType;
  title: string;
  ownerUserId: string;
  recordedOn: string;
  probability: number;
  impact: number;
  category: string;
  mitigation: string;
  sharedWithOwner: boolean;
  decisionStatus: string;
  details: string;
  lessonCategory: string;
  phase: string;
  whatHappened: string;
  recommendation: string;
  corrKind: string;
  deliverableId: string;
  email: string;
  phone: string;
  meetKind: string;
  /** `member:<userId>` or `stakeholder:<id>`. */
  attendees: string[];
  /** One decision per line. */
  decisions: string;
  actions: ActionRow[];
}

export interface ActionRow { title: string; ownerUserId: string; dueOn: string; done: boolean }
export const blankAction = (): ActionRow => ({ title: '', ownerUserId: '', dueOn: '', done: false });

export const FORM_BLANK: RecordForm = { type: 'risk', title: '', ownerUserId: '', recordedOn: '', probability: 3, impact: 3, category: 'schedule', mitigation: '', sharedWithOwner: false, decisionStatus: 'open', details: '', lessonCategory: 'schedule', phase: 'execution', whatHappened: '', recommendation: '', corrKind: 'mail', deliverableId: '', email: '', phone: '', meetKind: 'team', attendees: [], decisions: '', actions: [] };

const text = (v: unknown): string => (typeof v === 'string' ? v : '');

export function formFromRecord(r: RecordDetailDto): RecordForm {
  const d = r.data;
  return {
    ...FORM_BLANK,
    type: r.type as WritableRecordType,
    title: r.title,
    ownerUserId: r.ownerUserId ?? '',
    recordedOn: r.recordedOn,
    probability: Number(d.probability ?? 3),
    impact: Number(d.impact ?? 3),
    category: text(d.category) || FORM_BLANK.category,
    mitigation: text(d.mitigation),
    sharedWithOwner: r.sharedWithOwner,
    decisionStatus: r.type === 'dec' ? (r.status ?? 'open') : 'open',
    details: text(d.details),
    lessonCategory: r.type === 'lesson' ? text(d.category) : FORM_BLANK.lessonCategory,
    phase: text(d.phase) || FORM_BLANK.phase,
    whatHappened: text(d.whatHappened),
    recommendation: text(d.recommendation),
    corrKind: text(d.kind) || FORM_BLANK.corrKind,
    deliverableId: text(d.deliverableId),
    email: text(d.email),
    phone: text(d.phone),
    meetKind: text(d.kind) || FORM_BLANK.meetKind,
    attendees: (Array.isArray(d.attendees) ? (d.attendees as { kind: string; id: string }[]) : []).map((a) => `${a.kind}:${a.id}`),
    decisions: (Array.isArray(d.decisions) ? (d.decisions as string[]) : []).join('\n'),
    actions: (Array.isArray(d.actions) ? (d.actions as { title: string; ownerUserId: string | null; dueOn: string | null; done: boolean }[]) : []).map((a) => ({ title: a.title, ownerUserId: a.ownerUserId ?? '', dueOn: a.dueOn ?? '', done: a.done })),
  };
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const kindValid = (f: RecordForm): boolean => {
  if (f.type === 'lesson') return f.whatHappened.trim() !== '' && f.recommendation.trim() !== '';
  if (f.type === 'stake') return f.title.trim().length >= 2 && EMAIL.test(f.email.trim());
  if (f.type === 'meet') return f.actions.every((a) => a.title.trim() !== '');
  return true;
};
export const formValid = (f: RecordForm): boolean => f.title.trim() !== '' && kindValid(f);

const commonOf = (f: RecordForm) => ({ title: f.title.trim(), ownerUserId: f.ownerUserId || null, recordedOn: f.recordedOn || null });

/** The body the API takes for the chosen kind. */
export function inputOf(f: RecordForm): RecordInput {
  const common = commonOf(f);
  if (f.type === 'risk') return { type: 'risk', ...common, probability: f.probability, impact: f.impact, category: f.category as never, mitigation: f.mitigation.trim(), sharedWithOwner: f.sharedWithOwner };
  if (f.type === 'dec') return { type: 'dec', ...common, status: f.decisionStatus as never, details: f.details.trim() };
  if (f.type === 'lesson') return { type: 'lesson', ...common, category: f.lessonCategory as never, phase: f.phase as never, whatHappened: f.whatHappened.trim(), recommendation: f.recommendation.trim() };
  if (f.type === 'stake') return { type: 'stake', title: f.title.trim(), email: f.email.trim(), phone: f.phone.trim() || null };
  if (f.type === 'meet') return { type: 'meet', ...common, kind: f.meetKind as never, attendees: f.attendees.map((a) => ({ kind: a.split(':')[0] as 'member' | 'stakeholder', id: a.split(':')[1] ?? '' })), decisions: f.decisions.split('\n').map((d) => d.trim()).filter(Boolean), actions: f.actions.map((a) => ({ title: a.title.trim(), ownerUserId: a.ownerUserId || null, dueOn: a.dueOn || null, done: a.done })) };
  return { type: 'corr', ...common, kind: f.corrKind as never, deliverableId: f.deliverableId || null };
}
