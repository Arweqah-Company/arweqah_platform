// One file per run of «Solve with Claude» in docs/problem-fixes/entries (plan section 8b). The workflow renders it from the
// fields Claude wrote in .problem-fix/outcome.json, so its header and sections are always the same and the log can read them.
export const ENTRIES_DIR = 'docs/problem-fixes/entries';
export const LOG_FILE = 'docs/problem-fixes-log.md';
export const OUTCOMES = ['code_fix', 'no_code', 'needs_human', 'failed'];
export const TRAILER = 'Problem-Fix-Run';

const RIYADH_MOMENT = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** `2026-12-01 14:30` (Riyadh time, 24 hours, Latin digits): the platform writes every moment this way. */
export function formatMoment(date) {
  const p = Object.fromEntries(RIYADH_MOMENT.formatToParts(date).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

export const ticketLabel = (number) => `TKT-${String(number).padStart(6, '0')}`;
export const run8Of = (runId) => String(runId).replace(/-/g, '').slice(0, 8).toLowerCase();

export function entryFileName({ moment, ticketNumber, runId }) {
  return `${formatMoment(moment).slice(0, 10)}-t${ticketNumber}-${run8Of(runId)}.md`;
}
export const entryPath = (input) => `${ENTRIES_DIR}/${entryFileName(input)}`;

/** A headline of the entry is one line: no line breaks, no markdown pipes that would break the log's table. */
const oneLine = (text, max = 160) => String(text ?? '').replace(/\s+/g, ' ').replace(/\|/g, '/').trim().slice(0, max);
/** A section may be several lines, but a line may not start a heading of its own (it would break the entry's structure). */
const block = (text, max = 3000) => String(text ?? '').replace(/\r/g, '').replace(/^#/gm, '\\#').trim().slice(0, max);

const SECTION_FALLBACK = '_Not stated._';
const pr = (n) => (n ? `#${n}` : '-');

function revertSection({ outcome, runId, mode }) {
  if (outcome !== 'code_fix') return 'Nothing to revert: no code was merged by this run.';
  const live = mode === 'dev_and_live' ? `git fetch origin main && git log origin/main --grep "${TRAILER}: ${runId}" --format=%H   # production` : '';
  return [
    'Each environment has its own commit, found by the trailer the workflow wrote. On a branch from that environment:',
    '',
    '```',
    `git fetch origin dev && git log origin/dev --grep "${TRAILER}: ${runId}" --format=%H   # staging`,
    ...(live ? [live] : []),
    'git revert <sha>',
    '```',
    '',
    'Then open a pull request with the revert (the log entry of this run stays as the record).',
  ].filter((line, i, all) => line !== '' || all[i - 1] !== '').join('\n');
}

function docChanges(list) {
  if (!list?.length) return 'No plan, decision or README line was changed.';
  return list.map((c) => `- \`${oneLine(c.file, 120)}\`: ${oneLine(c.old, 200) || '(new)'} -> ${oneLine(c.new, 200)}`).join('\n');
}

function verification(v) {
  if (!v) return SECTION_FALLBACK;
  const lines = [];
  if (v.testName) lines.push(`- Test that failed first: \`${oneLine(v.testName, 200)}\``);
  if (v.before) lines.push(`- Before the fix: ${oneLine(v.before, 300)}`);
  if (v.after) lines.push(`- After the fix: ${oneLine(v.after, 300)}`);
  if (v.others) lines.push(`- Other checks: ${oneLine(v.others, 300)}`);
  return lines.join('\n') || SECTION_FALLBACK;
}

/** The text of one entry. `fields` is what Claude wrote; the rest comes from the run. */
export function renderEntry({ run, fields, outcome, devPr, livePr, reason }) {
  const f = fields ?? {};
  const sections = [
    `# ${ticketLabel(run.ticketNumber)} — ${oneLine(f.title, 100) || 'Problem report'}`,
    '',
    `- Run: ${run.runId}`,
    `- Ticket: ${ticketLabel(run.ticketNumber)}`,
    `- Mode: ${run.mode}`,
    `- Date: ${formatMoment(run.moment)}`,
    `- Outcome: ${outcome}`,
    `- Dev PR: ${devPr === '<x>' ? '#<x>' : pr(devPr)}`,
    `- Live PR: ${pr(livePr)}`,
    '',
    '## Problem',
    block(f.problem) || SECTION_FALLBACK,
    '',
    '## Root cause',
    block(f.rootCause) || SECTION_FALLBACK,
    '',
    '## Fix',
    block(f.fix) || SECTION_FALLBACK,
    '',
    '## Verification',
    verification(f.verification),
    '',
    '## How to revert',
    revertSection({ outcome, runId: run.runId, mode: run.mode }),
    '',
    '## Documents changed',
    docChanges(f.docChanges),
  ];
  if (reason) sections.push('', '## Why it stopped', block(reason, 1200));
  return `${sections.join('\n')}\n`;
}

/** What the log needs from an entry; null when the file is not in the format (the log builder then names the file). */
export function parseEntry(text, file) {
  const title = /^# (TKT-\d+) — (.+)$/m.exec(text);
  const field = (name) => new RegExp(`^- ${name}: (.*)$`, 'm').exec(text)?.[1]?.trim();
  const run = field('Run');
  const date = field('Date');
  const outcome = field('Outcome');
  if (!title || !run || !date || !outcome) return null;
  const firstLine = (heading) => {
    const body = new RegExp(`^## ${heading}\\n([\\s\\S]*?)(?=\\n## |$)`, 'm').exec(text)?.[1] ?? '';
    return body.split('\n').map((l) => l.trim()).find((l) => l && !l.startsWith('```')) ?? '';
  };
  return {
    file,
    ticket: title[1],
    title: title[2].trim(),
    run,
    run8: run8Of(run),
    mode: field('Mode') ?? '-',
    date,
    outcome,
    devPr: field('Dev PR') ?? '-',
    livePr: field('Live PR') ?? '-',
    problem: firstLine('Problem'),
    fix: firstLine('Fix'),
  };
}
