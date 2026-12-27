import type { EvalFileContent, EvalFileResult } from '@arweqah-platform/shared';

/** What a parsed or analysed file stands for as forms: the stages without the computed totals, the scale's numbers and the card. */
export function contentOfResult(r: Omit<EvalFileResult, 'saved'>): EvalFileContent {
  return {
    stages: r.stages.map(({ template: t }) => ({ stage: t.stage, name: t.name, resultsWeight: t.resultsWeight, behaviourWeight: t.behaviourWeight, extra: t.extra, ruleText: t.ruleText, resultsNote: t.resultsNote, criteria: t.criteria, behaviours: t.behaviours })),
    scale: r.scale ? { bands: r.scale.bands.map((b) => ({ name: b.name, from: b.from, to: b.to, description: b.description })) } : null,
    fiscal: r.fiscal ? { months: r.fiscal.card.months as NonNullable<EvalFileContent['fiscal']>['months'], notes: r.fiscal.card.notes } : null,
  };
}
