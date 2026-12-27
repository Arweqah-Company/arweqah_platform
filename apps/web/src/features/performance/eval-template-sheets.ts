import { DEFAULT_SCALE_BANDS, FISCAL_KINDS, FISCAL_MONTH_NAMES, PERFORMANCE_STAGES, type StageTemplate, type TemplatesDto } from '@arweqah-platform/shared';
import type { TFunction } from 'i18next';
import type { CellValue, ImportColumn, ImportSheet } from '@/shared/data-exchange/types';

export type EvalSheetId = 'stages' | 'extra' | 'criteria' | 'behaviours' | 'scale' | 'months' | 'notes';

type ColumnSpec = Omit<ImportColumn, 'header'>;

const column = (id: string, extra: Omit<ColumnSpec, 'id'> = {}): ColumnSpec => ({ id, ...extra });
const required = (id: string, extra: Omit<ColumnSpec, 'id'> = {}): ColumnSpec => column(id, { required: true, ...extra });
const stageColumn = required('stage', { options: PERFORMANCE_STAGES.map(String) });

/** The sheets of the evaluation template (FR-292): one per list, as the forms of the page have them. */
const COLUMNS: Record<EvalSheetId, ColumnSpec[]> = {
  stages: [stageColumn, required('name'), column('resultsWeight'), column('behaviourWeight'), column('ruleText'), column('resultsNote')],
  extra: [stageColumn, required('name'), required('points')],
  criteria: [stageColumn, required('name'), required('share')],
  behaviours: [stageColumn, required('code'), required('name'), column('question')],
  scale: [required('name'), column('from'), column('to'), column('description')],
  months: [required('month', { options: [...FISCAL_MONTH_NAMES] }), column('kind', { options: [...FISCAL_KINDS] })],
  notes: [required('month'), required('text')],
};

const kept = (templates: TemplatesDto | undefined, stage: number): StageTemplate | undefined => templates?.stages.find((s) => s.stage === stage);

const perStage = <T>(templates: TemplatesDto | undefined, items: (s: StageTemplate) => T[], cells: (item: T) => CellValue[]): CellValue[][] =>
  (templates?.stages ?? []).flatMap((s) => items(s).map((item) => [s.stage, ...cells(item)]));

/** What the template comes filled with: what is kept, and where nothing is kept yet the skeleton (five stages, the levels of the scale, the twelve months). */
function filled(templates: TemplatesDto | undefined, t: TFunction): Record<EvalSheetId, CellValue[][]> {
  const bands = templates?.scale ?? DEFAULT_SCALE_BANDS;
  const months = templates?.fiscal?.months ?? FISCAL_MONTH_NAMES.map((month) => ({ month, kind: '' }));
  return {
    stages: PERFORMANCE_STAGES.map((n) => {
      const s = kept(templates, n);
      return s ? [n, s.name, s.resultsWeight, s.behaviourWeight, s.ruleText, s.resultsNote] : [n, t(`file.template.stageNames.${n}`)];
    }),
    extra: perStage(templates, (s) => s.extra, (e) => [e.name, e.points]),
    criteria: perStage(templates, (s) => s.criteria, (c) => [c.name, c.share]),
    behaviours: perStage(templates, (s) => s.behaviours, (b) => [b.code, b.name, b.question]),
    scale: bands.map((b) => [b.name, b.from, b.to, b.description]),
    months: months.map((m) => [m.month, m.kind]),
    notes: (templates?.fiscal?.notes ?? []).map((n) => [n.month, n.text]),
  };
}

export function evalSheets(t: TFunction, templates?: TemplatesDto): (ImportSheet & { id: EvalSheetId })[] {
  const rows = filled(templates, t);
  return (Object.keys(COLUMNS) as EvalSheetId[]).map((id) => ({ id, name: t(`file.template.sheets.${id}`), columns: COLUMNS[id].map((c) => ({ ...c, header: t(`file.template.columns.${c.id}`) })), rows: rows[id] }));
}
