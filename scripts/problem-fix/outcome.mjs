// What Claude writes in .problem-fix/outcome.json (and .problem-fix/round.json after a review round), checked before anything is built from it.
const KINDS = ['code_fix', 'no_code', 'needs_human'];
const str = (v) => (typeof v === 'string' ? v : '');

export function validateOutcome(raw) {
  const reasons = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, reasons: ['outcome.json is not an object'] };
  if (!KINDS.includes(raw.kind)) reasons.push(`kind must be one of ${KINDS.join(', ')}`);
  if (!str(raw.title).trim()) reasons.push('title is missing');
  if (!str(raw.summary).trim()) reasons.push('summary is missing');
  if ((raw.kind === 'code_fix' || raw.kind === 'no_code') && !str(raw.commentAr).trim()) reasons.push('commentAr is missing');
  if (raw.kind === 'needs_human' && !str(raw.reason).trim()) reasons.push('reason is missing');
  if (raw.kind === 'code_fix' && !str(raw.verification?.testName).trim()) reasons.push('verification.testName is missing');
  if (raw.docChanges !== undefined && !Array.isArray(raw.docChanges)) reasons.push('docChanges must be a list');
  if (reasons.length) return { ok: false, reasons };
  return {
    ok: true,
    value: {
      kind: raw.kind,
      title: str(raw.title).trim(),
      summary: str(raw.summary).trim(),
      commentAr: str(raw.commentAr).trim(),
      reason: str(raw.reason).trim(),
      problem: str(raw.problem),
      rootCause: str(raw.rootCause),
      fix: str(raw.fix),
      verification: { testName: str(raw.verification?.testName), before: str(raw.verification?.before), after: str(raw.verification?.after), others: str(raw.verification?.others) },
      docChanges: (raw.docChanges ?? []).filter((c) => c && typeof c === 'object').map((c) => ({ file: str(c.file), old: str(c.old), new: str(c.new) })),
    },
  };
}

/** The answers to review comments Claude judged not real (a comment that is wrong or already settled is answered with the reason, not applied). */
export function validateRound(raw) {
  const replies = Array.isArray(raw?.replies) ? raw.replies : [];
  return replies.filter((r) => Number.isInteger(r?.commentId) && str(r?.text).trim()).map((r) => ({ commentId: r.commentId, text: str(r.text).trim().slice(0, 1500) }));
}

/** No mentions (they would notify people), no raw angle brackets, one line: for titles and the pull request text. */
export const publicText = (text, max = 200) => String(text ?? '').replace(/@/g, '(at)').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);

/** The pull request body: technical only (the repository is public), never the ticket's text. */
export function prBody({ run, outcome, mode, entry, trailer }) {
  const v = outcome.verification;
  const lines = ['## Summary', publicText(outcome.summary, 1500), ''];
  if (outcome.kind === 'code_fix') {
    lines.push('## Verification');
    if (v.testName) lines.push(`- Test that failed first: \`${publicText(v.testName, 200)}\``);
    if (v.before) lines.push(`- Before the fix: ${publicText(v.before, 300)}`);
    if (v.after) lines.push(`- After the fix: ${publicText(v.after, 300)}`);
    if (v.others) lines.push(`- Other checks: ${publicText(v.others, 300)}`);
    lines.push('');
  }
  lines.push('## Notes', `- Opened by the Solve-with-Claude workflow (mode: ${mode}) for ticket ${run.ticketLabel}, run \`${run.run8}\`.`, `- Record of the run: \`${entry}\``, '', `${trailer}`);
  return lines.join('\n');
}
