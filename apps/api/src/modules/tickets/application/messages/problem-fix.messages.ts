/** The fixed texts the ticket gets from the automatic fixing. The explanation after a fix is written by Claude; these are ours. */
export const STOPPED_COMMENT = {
  /** When a run stops without a fix, the employee reads only this: the reason is for the administrator, in the run's record. */
  ar: 'تعذّر إتمام الحل التلقائي لهذه المشكلة، وستتابعها الجهة المختصة.',
  /** A finished fix whose answer came without text. */
  noText: 'تمت معالجة المشكلة. يرجى التأكد من أن الأمر أصبح يعمل كما ينبغي.',
} as const;
