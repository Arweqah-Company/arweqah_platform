import type { PlanDateMode, PlanDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { EditRow } from './plan-edit';
import { fillDown, parseTsv, writeRange, type GridRange, type PasteResult } from './plan-paste';
import { calcRows, type Ctx } from './plan-schedule-ops';

interface Editor {
  rows: EditRow[];
  commit: (rows: EditRow[]) => void;
}

/** What the selected block of cells can do to the working rows: take pasted text (one value fills the block), clear, fill down. Each says how many cells it took and why the others were refused. Undefined without the edit key. */
export function useGridEdits(editor: Editor, ctx: Ctx, opts: { dateMode: PlanDateMode; plan: PlanDto; allowed: boolean }) {
  const { t, i18n } = useTranslation('projects');
  const { plan } = opts;
  const env = { ctx, dateMode: opts.dateMode, team: plan.team.map((m) => ({ userId: m.userId, names: [m.nameAr, m.nameEn] })) };
  const person = (id: string) => {
    const m = plan.team.find((x) => x.userId === id);
    return m ? ((i18n.language === 'ar' ? m.nameAr : m.nameEn) || m.nameAr) : '';
  };
  const report = (result: PasteResult) => {
    if (result.done > 0) editor.commit(result.rows);
    const why = result.refused[0];
    const done = t('plan.paste.done', { count: result.done });
    if (why) toast.warning(`${done} · ${t('plan.paste.refused', { count: result.refused.length, row: why.row + 1, reason: t(`plan.paste.${why.code}`) })}`);
    else toast.success(done);
  };
  if (!opts.allowed) return undefined;
  return {
    paste: (text: string, range: GridRange) => report(writeRange(editor.rows, range, parseTsv(text), env)),
    clear: (range: GridRange) => report(writeRange(editor.rows, range, [['']], env)),
    fillDown: (range: GridRange) => report(fillDown(editor.rows, range, { calc: calcRows(editor.rows, ctx), person, env })),
  };
}
