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
});
