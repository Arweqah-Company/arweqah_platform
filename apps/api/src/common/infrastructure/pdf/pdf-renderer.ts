import { join } from 'node:path';
import bidiFactory from 'bidi-js';
import PDFDocument from 'pdfkit';
import { PdfRenderer, type PdfSection, type PdfSpec, type PdfTable } from '../../application/pdf-renderer';

const bidi = bidiFactory();
const FONTS = join(__dirname, 'fonts');
const INK = '#0C2028';
const GREY = '#5B6671';
const BORDER = '#E4E7EB';
const SOFT = '#F4F5F7';
const PETROL = '#00415B';
const MARGIN = 50;
const LINE = 1.5;

interface Run {
  text: string;
  rtl: boolean;
}

const WORD = '[A-Za-z0-9][A-Za-z0-9.,:/+\\-_@%]*';
const LATIN_STRETCH = new RegExp(`[+-]?${WORD}(?: +(?:/ +)?${WORD})*`, 'g');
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

interface LineStyle {
  rtl: boolean;
  bold: boolean;
  /** The columns' weights; equal when absent. */
  widths?: number[];
  fill?: string;
  again?: () => void;
}

/** The left edge and width of each column, the first one at the start edge of the page. */
function columns(doc: PDFKit.PDFDocument, count: number, style: LineStyle): { x: number; width: number }[] {
  const weights = style.widths ?? Array.from({ length: count }, () => 1);
  const unit = (doc.page.width - MARGIN * 2) / Math.max(weights.reduce((sum, w) => sum + w, 0), 1);
  let start = 0;
  return weights.map((weight) => {
    const width = weight * unit;
    const x = style.rtl ? doc.page.width - MARGIN - start - width : MARGIN + start;
    start += width;
    return { x, width };
  });
}

/** Starts a new page when `height` does not fit on this one. */
function room(doc: PDFKit.PDFDocument, height: number): boolean {
  if (doc.y + height <= doc.page.height - MARGIN) return false;
  doc.addPage();
  return true;
}

/** One grid line: the cells side by side, each wrapped to its column; the line is as tall as its tallest cell. On a new page `again` redraws the header first. */
function tableLine(doc: PDFKit.PDFDocument, cells: string[], style: LineStyle): void {
  const font = () => doc.font(style.bold ? 'bold' : 'regular').fontSize(TABLE_FONT).fillColor(INK);
  font();
  const cols = columns(doc, cells.length, style);
  const wrapped = cells.map((c, i) => wrapLines(c || '—', (x) => doc.widthOfString(x) <= (cols[i]?.width ?? 0) - CELL_PAD * 2));
  const step = doc.currentLineHeight() * LINE;
  const height = Math.max(...wrapped.map((w) => w.length)) * step + CELL_PAD;
  if (room(doc, height)) {
    style.again?.();
    font();
  }
  const top = doc.y;
  if (style.fill) doc.rect(MARGIN, top - 2, doc.page.width - MARGIN * 2, height).fill(style.fill).fillColor(INK);
  wrapped.forEach((lines, i) => {
    const { x, width } = cols[i] ?? { x: MARGIN, width: 0 };
    lines.forEach((line, n) => drawLine(doc, line, { x: x + CELL_PAD, width: width - CELL_PAD * 2, y: top + n * step, rtl: style.rtl }));
  });
  doc.y = top + height;
  doc.moveTo(MARGIN, doc.y - 2).lineTo(doc.page.width - MARGIN, doc.y - 2).strokeColor(BORDER).lineWidth(0.5).stroke();
}

function drawTable(doc: PDFKit.PDFDocument, table: PdfTable, rtl: boolean): void {
  if (table.rows.length === 0 && table.empty) {
    doc.font('regular').fontSize(10).fillColor(GREY);
    paragraph(doc, table.empty, { rtl });
    doc.fillColor(INK);
    return;
  }
  const line = { rtl, widths: table.widths };
  const head = () => tableLine(doc, table.headers, { ...line, bold: true, fill: SOFT });
  head();
  for (const row of table.rows) tableLine(doc, row, { ...line, bold: false, again: head });
  if (table.totals) tableLine(doc, table.totals, { ...line, bold: true, again: head });
}

const TILES_PER_LINE = 5;
const TILE_GAP = 8;

/** One line of boxes: each a grey label over its figure. */
function tileLine(doc: PDFKit.PDFDocument, tiles: NonNullable<PdfSection['tiles']>, opts: { rtl: boolean; perLine: number }): void {
  const width = (doc.page.width - MARGIN * 2 - TILE_GAP * (opts.perLine - 1)) / opts.perLine;
  const inner = width - CELL_PAD * 4;
  doc.font('regular').fontSize(TABLE_FONT);
  const step = doc.currentLineHeight() * LINE;
  const labels = tiles.map((tile) => wrapLines(tile.label, (s) => doc.widthOfString(s) <= inner));
  const labelHeight = Math.max(...labels.map((l) => l.length)) * step;
  const height = labelHeight + 36;
  room(doc, height);
  const top = doc.y;
  tiles.forEach((tile, i) => {
    const offset = i * (width + TILE_GAP);
    const x = opts.rtl ? doc.page.width - MARGIN - offset - width : MARGIN + offset;
    doc.roundedRect(x, top, width, height, 8).strokeColor(BORDER).lineWidth(0.8).stroke();
    doc.font('regular').fontSize(TABLE_FONT).fillColor(GREY);
    labels[i]?.forEach((text, n) => drawLine(doc, text, { x: x + CELL_PAD * 2, width: inner, y: top + 8 + n * step, rtl: opts.rtl }));
    doc.font('bold').fontSize(15).fillColor(INK);
    drawLine(doc, tile.value, { x: x + CELL_PAD * 2, width: inner, y: top + 10 + labelHeight, rtl: opts.rtl });
  });
  doc.y = top + height + TILE_GAP;
}

function drawSection(doc: PDFKit.PDFDocument, section: PdfSection, rtl: boolean): void {
  room(doc, 90); // a heading is never left alone at the foot of a page
  doc.y += 10;
  if (section.heading) {
    doc.font('bold').fontSize(13).fillColor(PETROL);
    paragraph(doc, section.heading, { rtl });
  }
  if (section.note) {
    doc.font('regular').fontSize(TABLE_FONT).fillColor(GREY);
    paragraph(doc, section.note, { rtl });
  }
  doc.fillColor(INK);
  const tiles = section.tiles ?? [];
  const perLine = Math.min(tiles.length, TILES_PER_LINE);
  for (let i = 0; i < tiles.length; i += TILES_PER_LINE) tileLine(doc, tiles.slice(i, i + TILES_PER_LINE), { rtl, perLine });
  if (section.table) drawTable(doc, section.table, rtl);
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
    for (const section of spec.sections ?? []) drawSection(doc, section, rtl);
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
