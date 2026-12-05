import { join } from 'node:path';
import bidiFactory from 'bidi-js';
import PDFDocument from 'pdfkit';

/** One printable document: a title, an optional sub-line, and rows of label / value. Text may be Arabic, English or mixed. */
export interface PdfSpec {
  title: string;
  subtitle?: string;
  rows: { label: string; value: string }[];
  footer?: string;
  /** Right-to-left page (Arabic). */
  rtl: boolean;
}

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

/** Splits a logical line into runs of one direction, in the order they are drawn on the page (Unicode bidi: numbers and Latin words keep their direction inside Arabic lines; brackets are mirrored in right-to-left runs). */
export function visualRuns(source: string, rtlBase: boolean): Run[] {
  if (!source) return [];
  const text = rtlBase ? isolateLatin(source) : source;
  const chars = [...text];
  const embedding = bidi.getEmbeddingLevels(text, rtlBase ? 'rtl' : 'ltr');
  const order = chars.map((_, i) => i);
  for (const [from = 0, to = 0] of bidi.getReorderSegments(text, embedding)) {
    const part = order.slice(from, to + 1).reverse();
    order.splice(from, part.length, ...part);
  }
  const mirrored = bidi.getMirroredCharactersMap(text, embedding.levels);
  const runs: Run[] = [];
  for (const i of order) {
    const rtl = (embedding.levels[i] ?? 0) % 2 === 1;
    const ch = rtl ? (mirrored.get(i) ?? chars[i] ?? '') : (chars[i] ?? '');
    if (isIsolate(chars[i] ?? '')) continue;
    const last = runs[runs.length - 1];
    if (last && last.rtl === rtl) last.text += ch;
    else runs.push({ text: ch, rtl });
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

/** Draws the document in Tajawal and returns the PDF bytes. Arabic is shaped by the font and ordered by the Unicode bidi rules, so numbers and Latin words keep their direction inside Arabic lines. */
export function renderPdf(spec: PdfSpec): Promise<Buffer> {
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
    if (spec.footer) {
      doc.font('regular').fontSize(9).fillColor('#5B6671');
      paragraph(doc, spec.footer, { rtl });
    }
    doc.end();
  });
}
