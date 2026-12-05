/** One printable document: a title, an optional sub-line, and rows of label / value. Text may be Arabic, English or mixed. */
export interface PdfSpec {
  title: string;
  subtitle?: string;
  rows: { label: string; value: string }[];
  footer?: string;
  /** Right-to-left page (Arabic). */
  rtl: boolean;
}

/** Turns a document into PDF bytes (the brand font, Arabic shaped and ordered). */
export abstract class PdfRenderer {
  abstract render(spec: PdfSpec): Promise<Buffer>;
}
