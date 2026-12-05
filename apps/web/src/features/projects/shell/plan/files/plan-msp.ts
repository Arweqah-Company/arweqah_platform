import type { DependencyType, PlanRowDto } from '@arweqah-platform/shared';
import { ISO_DAY, type FileProblem, type FileRow } from './plan-file-types';

/** MS Project's link types: 0 FF, 1 FS, 2 SF, 3 SS. */
const TYPE_TO_MSP: Record<DependencyType, number> = { FF: 0, FS: 1, SF: 2, SS: 3 };
const MSP_TO_TYPE: Record<number, DependencyType> = { 0: 'FF', 1: 'FS', 2: 'SF', 3: 'SS' };
/** A lag in MS Project is in tenths of a minute: a working day of 8 hours is 4800. */
const LAG_PER_DAY = 4800;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The plan as an MS Project XML file (tasks with outline level, dates, percent complete, milestone, summary and predecessor links). */
export function planToMspXml(rows: PlanRowDto[], title: string): string {
  const uid = new Map(rows.map((r, i) => [r.id, i + 1]));
  const tasks = rows.map((r, i) => {
    const links = r.dependencies.map((d) => `<PredecessorLink><PredecessorUID>${uid.get(d.predecessorId) ?? 0}</PredecessorUID><Type>${TYPE_TO_MSP[d.type]}</Type><LinkLag>${d.lag * LAG_PER_DAY}</LinkLag><LagFormat>7</LagFormat></PredecessorLink>`).join('');
    return `<Task><UID>${i + 1}</UID><ID>${i + 1}</ID><Name>${esc(r.name)}</Name><WBS>${esc(r.wbs)}</WBS><OutlineLevel>${r.level + 1}</OutlineLevel><Summary>${r.leaf ? 0 : 1}</Summary><Milestone>${r.milestone ? 1 : 0}</Milestone>${r.start ? `<Start>${r.start}T08:00:00</Start>` : ''}${r.end ? `<Finish>${r.end}T17:00:00</Finish>` : ''}<PercentComplete>${Math.round(r.progress)}</PercentComplete>${r.actualStart ? `<ActualStart>${r.actualStart}T08:00:00</ActualStart>` : ''}${r.actualEnd ? `<ActualFinish>${r.actualEnd}T17:00:00</ActualFinish>` : ''}${links}</Task>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<Project xmlns="http://schemas.microsoft.com/project"><Name>${esc(title)}</Name><Tasks><Task><UID>0</UID><ID>0</ID><Name>${esc(title)}</Name><OutlineLevel>0</OutlineLevel></Task>${tasks.join('')}</Tasks></Project>\n`;
}

const text = (el: Element, tag: string): string => el.getElementsByTagName(tag)[0]?.textContent?.trim() ?? '';
const dayOf = (v: string): string | null => (ISO_DAY.test(v.slice(0, 10)) ? v.slice(0, 10) : null);

/** Reads an MS Project XML file: every task except the project summary (UID 0), its outline level, dates, percent complete, milestone and predecessor links (by UID, lag in days). Tasks with no name are skipped with their position. */
export function rowsFromMspXml(xml: string): { rows: FileRow[]; problems: FileProblem[] } | null {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length > 0) return null;
  const problems: FileProblem[] = [];
  const rows: FileRow[] = [];
  [...doc.getElementsByTagName('Task')].forEach((task, i) => {
    const id = text(task, 'UID');
    if (id === '0') return;
    const name = text(task, 'Name');
    const level = Number(text(task, 'OutlineLevel')) - 1;
    if (!name) return void problems.push({ line: i + 1, code: 'noName' });
    if (!Number.isInteger(level) || level < 0 || level > 3) return void problems.push({ line: i + 1, code: 'badLevel' });
    const preds = [...task.getElementsByTagName('PredecessorLink')].map((p) => ({ uid: text(p, 'PredecessorUID'), type: MSP_TO_TYPE[Number(text(p, 'Type'))] ?? 'FS', lag: Math.round(Number(text(p, 'LinkLag') || 0) / LAG_PER_DAY) }));
    rows.push({ uid: id, line: i + 1, level, name, start: dayOf(text(task, 'Start')), end: dayOf(text(task, 'Finish')), progress: Math.max(0, Math.min(100, Math.round(Number(text(task, 'PercentComplete')) || 0))), assignee: '', milestone: text(task, 'Milestone') === '1', preds, actualStart: dayOf(text(task, 'ActualStart')), actualEnd: dayOf(text(task, 'ActualFinish')), noEarlierThan: null, bindingDate: null });
  });
  return { rows, problems };
}
