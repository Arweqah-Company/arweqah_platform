/** A grid: a header line and the rows of cells (and a last totals line), the header repeated on each page. Columns are equal unless `widths` gives their weights. */
export interface PdfTable {
  headers: string[];
  rows: string[][];
  totals?: string[];
  widths?: number[];
  /** Written instead of the grid when there are no rows. */
  empty?: string;
}

/** A titled part of a document: boxes with one figure each (at most five on a line), then a grid. */
export interface PdfSection {
  heading?: string;
  note?: string;
  tiles?: { label: string; value: string }[];
  table?: PdfTable;
}

/** One printable document: a title, an optional sub-line, and rows of label / value. Text may be Arabic, English or mixed. */
export interface PdfSpec {
  title: string;
  subtitle?: string;
  rows: { label: string; value: string }[];
  /** An optional grid after the rows. */
  table?: PdfTable;
  /** Optional titled parts after that. */
  sections?: PdfSection[];
  footer?: string;
  /** Right-to-left page (Arabic). */
  rtl: boolean;
}

/** Turns a document into PDF bytes (the brand font, Arabic shaped and ordered). */
export abstract class PdfRenderer {
  abstract render(spec: PdfSpec): Promise<Buffer>;
}
