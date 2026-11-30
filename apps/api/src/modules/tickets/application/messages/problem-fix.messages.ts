/** The fixed texts the ticket gets from the automatic fixing. The explanation after a fix is written by Claude; these are ours. */
export const STOPPED_COMMENT = {
  /** When a run stops without a fix, the employee reads only this: the reason is for the administrator, in the run's record. */
  ar: 'تعذّر إتمام الحل التلقائي لهذه المشكلة، وستتابعها الجهة المختصة.',
  /** A finished fix whose answer came without text. */
  noText: 'تمت معالجة المشكلة. يرجى التأكد من أن الأمر أصبح يعمل كما ينبغي.',
} as const;

/** A notice for the people who hold the key of the automatic fix: both languages, with the ticket's number and title. */
export interface FixNoticeText {
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
}

const WHAT_HAPPENED = {
  dry_run: { ar: 'فُتح طلب الدمج فقط (وضع تجريبي).', en: 'Only the pull request was opened (trial mode).' },
  dev_only: { ar: 'دُمج الإصلاح في dev (staging).', en: 'The fix was merged into dev (staging).' },
  dev_and_live: { ar: 'دُمج الإصلاح في dev وفي LIVE.', en: 'The fix was merged into dev and live.' },
} as const;

type Mode = keyof typeof WHAT_HAPPENED;

/** The fix is done (or the answer was written): what happened depends on how far this run was allowed to go. */
export function solvedNotice(ticket: { number: string; title: string }, mode: Mode, noCode: boolean): FixNoticeText {
  const happened = noCode ? { ar: 'ردّ Claude بأن المشكلة ليست في الكود وكتب الشرح على التذكرة.', en: 'Claude found the problem is not in the code and wrote the explanation on the ticket.' } : WHAT_HAPPENED[mode];
  return {
    titleAr: `تم حل التذكرة ${ticket.number} تلقائيًا بواسطة Claude`,
    titleEn: `Ticket ${ticket.number} was solved automatically by Claude`,
    bodyAr: `${ticket.title} — ${happened.ar} وطُلب إغلاق التذكرة.`,
    bodyEn: `${ticket.title} — ${happened.en} A close request was sent.`,
  };
}

/** The fix is recorded but the ticket could not take the answer. */
export function warningNotice(ticket: { number: string; title: string }): FixNoticeText {
  return {
    titleAr: `حُلّت التذكرة ${ticket.number} لكنها تحتاج نظرك`,
    titleEn: `Ticket ${ticket.number} was solved but needs your look`,
    bodyAr: `${ticket.title} — سُجّل الإصلاح لكن تعذّر تحديث التذكرة؛ افتح التذكرة وراجع سجل التشغيل.`,
    bodyEn: `${ticket.title} — The fix is recorded but the ticket could not be updated; open the ticket and check the run.`,
  };
}

/** The run ended without a finished fix (it stopped, failed, the deploy failed, or it ran out of time). */
export function stoppedNotice(ticket: { number: string; title: string }): FixNoticeText {
  return {
    titleAr: `تعذّر الحل التلقائي للتذكرة ${ticket.number}`,
    titleEn: `The automatic fix of ticket ${ticket.number} could not finish`,
    bodyAr: `${ticket.title} — تحتاج التذكرة مراجعتك؛ سبب الوقوف في بطاقة الحل التلقائي.`,
    bodyEn: `${ticket.title} — The ticket needs your attention; the reason is on the automatic fix card.`,
  };
}
