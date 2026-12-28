import { describe, expect, it } from 'vitest';
import { PdfkitRenderer, visualRuns, wrapLines } from './pdf-renderer';

describe('pdf renderer', () => {
  it('orders an Arabic line with a number: the number stays one left-to-right run and is drawn on the left of the words before it', () => {
    const runs = visualRuns('طلب تغيير 2026', true);
    expect(runs.map((r) => r.text)).toEqual(['2026', 'طلب تغيير ']);
    expect(runs.map((r) => r.rtl)).toEqual([false, true]);
  });

  it('keeps a date and Latin words in reading order after an Arabic word', () => {
    expect(visualRuns('بتاريخ 2026-12-01', true).map((r) => r.text)).toEqual(['2026-12-01', 'بتاريخ ']);
    expect(visualRuns('مرحلة Phase A', true).map((r) => r.text)).toEqual(['Phase A', 'مرحلة ']);
  });

  it('keeps a share and «rated / closed» as written on a right-to-left line', () => {
    expect(visualRuns('3 / 10', true).map((r) => r.text)).toEqual(['3 / 10']);
    expect(visualRuns('33%', true).map((r) => r.text)).toEqual(['33%']);
  });

  it('keeps an English line in logical order', () => {
    expect(visualRuns('Change 12', false).map((r) => r.text)).toEqual(['Change 12']);
  });

  it('wraps by words, and keeps an empty line for a blank paragraph', () => {
    expect(wrapLines('aa bb cc\n\ndd', (s) => s.length <= 5)).toEqual(['aa bb', 'cc', '', 'dd']);
  });

  it('renders a PDF with Arabic text', async () => {
    const pdf = await new PdfkitRenderer().render({ title: 'طلب تغيير 1', subtitle: 'مشروع', rows: [{ label: 'العنوان', value: 'زيادة الكمية 10,000' }], footer: 'تم الإنشاء', rtl: true });
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(2000);
  });

  it('draws a table that runs over several pages, in Arabic and English', async () => {
    const rows = Array.from({ length: 120 }, (_, n) => [`بند ${n}`, 'Open', '2026-12-01', `${n * 1000}`]);
    const pdf = await new PdfkitRenderer().render({ title: 'تقرير', rows: [], table: { headers: ['الاسم', 'Status', 'التاريخ', 'المبلغ'], rows, totals: ['الإجمالي', '', '', '1000'] }, rtl: true });
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect((pdf.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length).toBeGreaterThan(2);
  });

  it('draws titled parts with boxes and weighted tables, in both directions, over several pages', async () => {
    const section = {
      heading: 'تقييم المرسلين',
      note: 'النِّسب من المقيَّمة فقط',
      tiles: Array.from({ length: 6 }, (_, n) => ({ label: `مؤشر طويل الاسم رقم ${n}`, value: `${n}%` })),
      table: { headers: ['الرقم', 'العنوان'], widths: [1, 4], rows: Array.from({ length: 90 }, (_, n) => [`TKT-${n}`, 'تذكرة طويلة العنوان']) },
    };
    for (const rtl of [true, false]) {
      const pdf = await new PdfkitRenderer().render({ title: 'تقرير', rows: [], sections: [section, { table: { headers: ['a'], rows: [], empty: 'لا شيء' } }], rtl });
      expect((pdf.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length).toBeGreaterThan(1);
    }
  });
});
