import { join } from 'node:path';
import bidiFactory from 'bidi-js';
import PDFDocument from 'pdfkit';
import { PdfRenderer, type PdfSpec } from '../../application/pdf-renderer';

const bidi = bidiFactory();
const FONTS = join(__dirname, 'fonts');
const MARGIN = 50;
const LINE = 1.5;

interface Run {
  text: string;
  rtl: boolean;
}

const WORD = '[A-Za-z0-9][A-Za-z0-9.,:/+\\-_@]*';
const LATIN_STRETCH = new RegExp(`[+-]?${WORD}(?: +${WORD})*`, 'g');
const isIsolate = (ch: string): boolean => ch === '\u2066' || ch === '\u2069';

/** Numbers, dates and Latin words are wrapped in left-to-right isolates so «2026-12-01» stays in that order after an Arabic word (the bidi rules alone would turn it into «01-12-2026»). */
const isolateLatin = (text: string): string => text.replace(LATIN_STRETCH, (m) => `\u2066${m}\u2069`);

/** Adds a character to the last run when it has the same direction, else starts a new run. */
function append(runs: Run[], next: Run): void {
  const last = runs[runs.length - 1];
  if (last && last.rtl === next.rtl) last.text += next.text;
  else runs.push(next);
}

/** The characters of a line in the order they are drawn: the Unicode reorder segments applied to the positions. */
function visualOrder(text: string, embedding: ReturnType<typeof bidi.getEmbeddingLevels>): number[] {
  const order = [...text].map((_, i) => i);
  for (const [from = 0, to = 0] of bidi.getReorderSegments(text, embedding)) {
    const part = order.slice(from, to + 1).reverse();
    order.splice(from, part.length, ...part);
  }
  return order;
}

/** Splits a logical line into runs of one direction, in the order they are drawn on the page (Unicode bidi: numbers and Latin words keep their direction inside Arabic lines; brackets are mirrored in right-to-left runs). */
export function visualRuns(source: string, rtlBase: boolean): Run[] {
  if (!source) return [];
  const text = rtlBase ? isolateLatin(source) : source;
  const chars = [...text];
  const embedding = bidi.getEmbeddingLevels(text, rtlBase ? 'rtl' : 'ltr');
  const mirrored = bidi.getMirroredCharactersMap(text, embedding.levels);
  const runs: Run[] = [];
  for (const i of visualOrder(text, embedding)) {
    const ch = chars[i] ?? '';
    if (isIsolate(ch)) continue;
    const rtl = (embedding.levels[i] ?? 0) % 2 === 1;
    append(runs, { text: rtl ? (mirrored.get(i) ?? ch) : ch, rtl });
  }
  // A right-to-left run was collected in visual order; the font wants it in reading order.
  return runs.map((r) => (r.rtl ? { ...r, text: [...r.text].reverse().join('') } : r));
}

/** Breaks logical text into lines that fit the width, by words. */
export function wrapLines(text: string, fits: (s: string) => boolean): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (line && !fits(next)) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

function drawLine(doc: PDFKit.PDFDocument, text: string, area: { x: number; width: number; y: number; rtl: boolean }): void {
  const runs = visualRuns(text, area.rtl);
  const total = runs.reduce((sum, r) => sum + doc.widthOfString(r.text), 0);
  let x = area.rtl ? area.x + area.width - total : area.x;
  for (const run of runs) {
    doc.text(run.text, x, area.y, { lineBreak: false, features: run.rtl ? ['rtla'] : [] });
    x += doc.widthOfString(run.text);
  }
}

function paragraph(doc: PDFKit.PDFDocument, text: string, opts: { rtl: boolean; x?: number; width?: number }): void {
  const x = opts.x ?? MARGIN;
  const width = opts.width ?? doc.page.width - MARGIN * 2;
  for (const line of wrapLines(text, (s) => doc.widthOfString(s) <= width)) {
    if (doc.y + doc.currentLineHeight() * LINE > doc.page.height - MARGIN) doc.addPage();
    drawLine(doc, line, { x, width, y: doc.y, rtl: opts.rtl });
    doc.y += doc.currentLineHeight() * LINE;
  }
}

const CELL_PAD = 4;
const TABLE_FONT = 9;

/** One grid line: the cells side by side (the first cell at the start edge), each wrapped to its column; the line is as tall as its tallest cell. A new page is started first when it does not fit, and `again` redraws the header there. */
function tableLine(doc: PDFKit.PDFDocument, cells: string[], opts: { rtl: boolean; bold: boolean; again?: () => void }): void {
  const width = (doc.page.width - MARGIN * 2) / Math.max(cells.length, 1);
  doc.font(opts.bold ? 'bold' : 'regular').fontSize(TABLE_FONT);
  const wrapped = cells.map((c) => wrapLines(c || '—', (x) => doc.widthOfString(x) <= width - CELL_PAD * 2));
  const step = doc.currentLineHeight() * LINE;
  const height = Math.max(...wrapped.map((w) => w.length)) * step + CELL_PAD;
  if (doc.y + height > doc.page.height - MARGIN) {
    doc.addPage();
    opts.again?.();
    doc.font(opts.bold ? 'bold' : 'regular').fontSize(TABLE_FONT);
  }
  const top = doc.y;
  wrapped.forEach((lines, i) => {
    const x = MARGIN + (opts.rtl ? cells.length - 1 - i : i) * width + CELL_PAD;
    lines.forEach((line, n) => drawLine(doc, line, { x, width: width - CELL_PAD * 2, y: top + n * step, rtl: opts.rtl }));
  });
  doc.y = top + height;
  doc.moveTo(MARGIN, doc.y - 2).lineTo(doc.page.width - MARGIN, doc.y - 2).strokeColor('#E4E7EB').lineWidth(0.5).stroke();
}

function drawTable(doc: PDFKit.PDFDocument, table: NonNullable<PdfSpec['table']>, rtl: boolean): void {
  const head = () => tableLine(doc, table.headers, { rtl, bold: true });
  head();
  for (const row of table.rows) tableLine(doc, row, { rtl, bold: false, again: head });
  if (table.totals) tableLine(doc, table.totals, { rtl, bold: true, again: head });
}

/** Draws the document in Tajawal and returns the PDF bytes. Arabic is shaped by the font and ordered by the Unicode bidi rules, so numbers and Latin words keep their direction inside Arabic lines. */
function renderPdf(spec: PdfSpec): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: MARGIN, info: { Title: spec.title } });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.registerFont('regular', join(FONTS, 'Tajawal-Regular.ttf'));
    doc.registerFont('bold', join(FONTS, 'Tajawal-Bold.ttf'));
    const rtl = spec.rtl;
    doc.font('bold').fontSize(20);
    paragraph(doc, spec.title, { rtl });
    if (spec.subtitle) {
      doc.font('regular').fontSize(12).fillColor('#5B6671');
      paragraph(doc, spec.subtitle, { rtl });
    }
    doc.fillColor('#0C2028').moveDown(0.8);
    for (const row of spec.rows) {
      doc.font('bold').fontSize(11);
      paragraph(doc, row.label, { rtl });
      doc.font('regular').fontSize(12);
      paragraph(doc, row.value || '—', { rtl });
      doc.y += 6;
    }
    if (spec.table) drawTable(doc, spec.table, rtl);
    if (spec.footer) {
      doc.font('regular').fontSize(9).fillColor('#5B6671');
      paragraph(doc, spec.footer, { rtl });
    }
    doc.end();
  });
}

export class PdfkitRenderer extends PdfRenderer {
  render(spec: PdfSpec): Promise<Buffer> {
    return renderPdf(spec);
  }
}
