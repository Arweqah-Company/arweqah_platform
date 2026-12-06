import type { ChangeRequestDto } from '@arweqah-platform/shared';
import type { PdfSpec } from '../../../../common/application/pdf-renderer';
import { CHANGE_PDF_WORDS, CHANGE_STATUS_WORDS } from '../messages/change-email.messages';

const number = (n: number) => n.toLocaleString('en-US');
const signed = (n: number) => (n > 0 ? `+${number(n)}` : number(n));

/** `ت-001`: the request's number in its project. */
export const changeCode = (seq: number): string => `ت-${String(seq).padStart(3, '0')}`;

/** The values of the `{{variables}}` for one request; the value impact reads «—» for a person without the amounts key; the owner link is empty while the project has no working link. */
export function changeVariables(change: ChangeRequestDto, projectName: string, portalUrl: string | null = null): Record<string, string> {
  return {
    '{{رقم_الطلب}}': changeCode(change.seq),
    '{{اسم_المشروع}}': projectName,
    '{{عنوان_الطلب}}': change.title,
    '{{أثر_القيمة}}': change.valueImpact === null ? '—' : `${signed(change.valueImpact)} ريال`,
    '{{أثر_المدة}}': `${signed(change.durationImpact)} يوم`,
    '{{حالة_الطلب}}': CHANGE_STATUS_WORDS[change.status] ?? change.status,
    '{{رابط_الجهة}}': portalUrl ?? '',
  };
}

/** Replaces each known `{{variable}}`; an unknown one stays as typed. */
export const fillTemplate = (template: string, values: Record<string, string>): string => template.replace(/\{\{[^{}]+\}\}/g, (token) => values[token] ?? token);

/** The PDF of a change request: its number and title, the project, and every field of the request. */
export function changePdf(change: ChangeRequestDto, projectName: string): PdfSpec {
  const w = CHANGE_PDF_WORDS;
  const deliverables = change.deliverables.map((d) => `${d.code} ${d.name}`).join('\n');
  return {
    rtl: true,
    title: `${w.title} ${changeCode(change.seq)}`,
    subtitle: `${w.project}: ${projectName}`,
    rows: [
      { label: w.titleField, value: change.title },
      { label: w.requestedOn, value: change.requestedOn },
      { label: w.status, value: CHANGE_STATUS_WORDS[change.status] ?? change.status },
      ...(change.valueImpact === null ? [] : [{ label: w.valueImpact, value: signed(change.valueImpact) }]),
      { label: w.durationImpact, value: signed(change.durationImpact) },
      { label: w.assessment, value: change.assessment },
      { label: w.description, value: change.description },
      { label: w.deliverables, value: deliverables },
    ],
    footer: w.footer,
  };
}

/** `change-request-001.pdf`: Latin so every mail client and file system keeps it. */
export const changePdfName = (seq: number): string => `change-request-${String(seq).padStart(3, '0')}.pdf`;
