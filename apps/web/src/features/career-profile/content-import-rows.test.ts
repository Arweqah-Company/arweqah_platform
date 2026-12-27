import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import { readImportSheets } from '@/shared/data-exchange/read-sheet';
import { buildWorkbookTemplate } from '@/shared/data-exchange/template';
import type { ImportSheet, SheetRow } from '@/shared/data-exchange/types';
import { CODE, toTitles } from './content-import-rows';
import { contentSheets } from './content-import-sheets';

const specs = contentSheets(['yes', 'no']);
const headers = Object.fromEntries(specs.map((s) => [s.id, Object.fromEntries([CODE, ...s.columns.map((c) => c.id)].map((id) => [id, id]))]));
const t = ((key: string) => key) as unknown as TFunction;
const row = (sheetId: string, rowNumber: number, cells: Record<string, string>): SheetRow => ({ sheet: sheetId, sheetId, rowNumber, cells: { [CODE]: 'ops-1', ...cells } });
const read = (rows: SheetRow[]) => toTitles(rows, { specs, headers, t, tc: t });
const unit = { period: 'P1', priority: 'إلزامي', title: 'U', duration: 'ساعتان', language: 'عربي' };
const competency = (column: string, name = 'C', value = '') => row('competencies', 2, { name, column, value });

describe('the rows of the content file (FR-290)', () => {
  it('builds only the lists that have rows and the single fields that are filled', () => {
    const [title] = read([
      row('general', 2, { summary: 'S', badgeRule: 'R' }),
      row('responsibilities', 2, { title: 'A', task: 't1' }),
      row('responsibilities', 3, { title: 'A', task: 't2' }),
      row('levels', 2, { level: 'L9' }),
      row('levels', 3, { level: 'L5' }),
      competency('L9', 'C', 'خبير'),
      competency('L5', 'D'),
      row('units', 2, unit),
      row('units', 3, { ...unit, title: 'V' }),
    ]);
    expect(title?.titleCode).toBe('OPS-1');
    expect(title?.content).toEqual({
      summary: 'S',
      responsibilities: [{ title: 'A', tasks: ['t1', 't2'] }],
      competencyColumns: ['L9', 'L5'],
      competencies: [{ name: 'C', values: ['خبير', ''] }, { name: 'D', values: ['', ''] }],
      learning: { rule: 'R', periods: [{ name: 'P1', units: [expect.objectContaining({ title: 'U', minutes: 120 }), expect.objectContaining({ title: 'V' })] }] },
    });
  });

  it('refuses the whole title when a row is wrong, or the one-row sheet has two', () => {
    const [bad] = read([row('kpis', 2, { text: 'ok' }), row('units', 2, { ...unit, duration: '??' })]);
    expect(bad?.content).toBeUndefined();
    expect(bad?.rows.map((r) => r.errors.length > 0)).toEqual([true, true]);
    const [twice] = read([row('general', 2, { ackText: 'a' }), row('general', 3, { ackText: 'b' })]);
    expect(twice?.rows[1]?.errors).toContain('contentImport.oneRow');
  });

  it('wants both competency sheets, with listed levels', () => {
    const level = row('levels', 2, { level: 'L9' });
    expect(read([competency('L9')])[0]?.rows[0]?.errors).toContain('contentImport.needsLevels');
    expect(read([level])[0]?.rows[0]?.errors).toContain('contentImport.needsCompetencies');
    expect(read([level, competency('L1')])[0]?.rows[1]?.errors).toContain('contentImport.unknownLevel');
  });

  it('refuses two rows of the same competency and level instead of keeping the first', () => {
    const [title] = read([row('levels', 2, { level: 'L9' }), competency('L9', 'C', 'أساسي'), row('competencies', 3, { name: 'C', column: 'L9', value: 'خبير' })]);
    expect(title?.content).toBeUndefined();
    expect(title?.rows[2]?.errors).toContain('contentImport.duplicateCompetency');
  });

  it('reads each sheet of a filled workbook, and refuses one that holds no rows', async () => {
    const sheets: ImportSheet[] = [{ id: 'kpis', name: '1-kpis', columns: [{ id: CODE, header: 'code', required: true, options: ['A'] }] }, { id: 'general', name: '2-general', columns: [{ id: 'ackText', header: 'ack' }] }];
    const names = { template: 'T', lists: 'Lists', prompts: { date: { title: 'd', text: 'd' }, phone: { title: 'p', text: 'p' } } };
    await expect(readImportSheets(new File([await buildWorkbookTemplate(sheets, names)], 'x.xlsx'), sheets)).rejects.toMatchObject({ reason: 'empty' });
    const { default: write } = await import('write-excel-file/universal');
    const filled = await write([{ sheet: '1-kpis', data: [[{ value: 'code *' }], [{ value: 'A' }]] }, { sheet: '2-general', data: [[{ value: 'ack' }], [{ value: 'yes' }]] }]).toBlob();
    await expect(readImportSheets(new File([filled], 'x.xlsx'), sheets)).resolves.toEqual([
      { sheet: '1-kpis', sheetId: 'kpis', rowNumber: 2, cells: { [CODE]: 'A' } },
      { sheet: '2-general', sheetId: 'general', rowNumber: 2, cells: { ackText: 'yes' } },
    ]);
  });
});
