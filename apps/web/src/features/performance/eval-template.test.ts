import { resultOfContent } from '@arweqah-platform/shared';
import i18n from 'i18next';
import { beforeAll, describe, expect, it } from 'vitest';
import { readImportSheets } from '@/shared/data-exchange/read-sheet';
import { buildWorkbookTemplate } from '@/shared/data-exchange/template';
import type { SheetRow } from '@/shared/data-exchange/types';
import { TEMPLATES } from '../../../test/performance-fixtures';
import { readTemplate } from './eval-template-content';
import { evalSheets } from './eval-template-sheets';
import { performanceFeature } from '.';

const names = { template: '', lists: 'القوائم', prompts: { date: { title: '', text: '' }, phone: { title: '', text: '' } } };
const sheetRow = (sheetId: string, cells: Record<string, string>, rowNumber = 2): SheetRow => ({ sheetId, sheet: sheetId, rowNumber, cells });

describe('The evaluation file template (FR-292)', () => {
  beforeAll(() => {
    for (const [lng, resources] of Object.entries(performanceFeature.i18n!)) i18n.addResourceBundle(lng, 'performance', resources, true, true);
  });
  const sheets = () => evalSheets(i18n.getFixedT('ar', 'performance'), TEMPLATES);

  it('comes back from the downloaded workbook as what is kept, leaving out the stages nobody filled', async () => {
    const blob = await buildWorkbookTemplate(sheets(), names);
    const file = new File([await blob.arrayBuffer()], 'template.xlsx');
    const { content, errors } = readTemplate(await readImportSheets(file, sheets()), sheets(), i18n.getFixedT('ar'));
    expect(errors).toEqual([]);
    expect(content.stages.map((s) => s.stage)).toEqual([1, 2]);
    const result = resultOfContent(content);
    expect(result.stages.map((s) => s.template)).toEqual(TEMPLATES.stages);
    expect(result.scale?.bands.map((b) => [b.from, b.to])).toEqual(TEMPLATES.scale?.map((b) => [b.from, b.to]));
    expect(result.fiscal?.card).toEqual(TEMPLATES.fiscal);
  });

  it('names the sheet and the row of a wrong cell, and refuses an item of a stage the stages sheet does not list', () => {
    const rows = [sheetRow('stages', { stage: '1', name: 'التأسيس', resultsWeight: 'ستون', behaviourWeight: '40' }), sheetRow('criteria', { stage: '4', name: 'معيار', share: '100' }, 3), sheetRow('months', { month: 'أبريل', kind: 'عطلة' }, 4)];
    const { errors } = readTemplate(rows, sheets(), i18n.getFixedT('ar'));
    expect(errors).toHaveLength(3);
    expect(errors.join('\n')).toContain('stages، صف 2');
    expect(errors.join('\n')).toContain('المرحلة 4 ليست في ورقة المراحل.');
    expect(errors.join('\n')).toContain('months، صف 4');
  });

  it('wants a value in a required number cell, and keeps a written zero', () => {
    const stage = sheetRow('stages', { stage: '1', name: 'س', resultsWeight: '60', behaviourWeight: '40' });
    const blank = readTemplate([stage, sheetRow('extra', { stage: '1', name: 'تعلم', points: '' }, 3), sheetRow('criteria', { stage: '1', name: 'معيار', share: '' }, 4)], sheets(), i18n.getFixedT('ar'));
    expect(blank.errors).toHaveLength(2);
    expect(readTemplate([stage, sheetRow('extra', { stage: '1', name: 'تعلم', points: '0' }, 3)], sheets(), i18n.getFixedT('ar')).errors).toEqual([]);
  });

  it('does not drop card notes in silence when no month has a kind', () => {
    const rows = [sheetRow('months', { month: 'أبريل', kind: '' }), sheetRow('notes', { month: 'أبريل', text: 'ملاحظة' }, 3)];
    expect(readTemplate(rows, sheets(), i18n.getFixedT('ar')).errors.join()).toContain('notes، صف 3');
  });

  it('brings back a kept text that starts with a dash as it is', async () => {
    const kept = { ...TEMPLATES, stages: TEMPLATES.stages.map((s) => ({ ...s, ruleText: '- يقيّم المدير' })) };
    const filled = evalSheets(i18n.getFixedT('ar', 'performance'), kept);
    const blob = await buildWorkbookTemplate(filled, names);
    const { content } = readTemplate(await readImportSheets(new File([await blob.arrayBuffer()], 't.xlsx'), filled), filled, i18n.getFixedT('ar'));
    expect(content.stages[0]?.ruleText).toBe('- يقيّم المدير');
  });
});
