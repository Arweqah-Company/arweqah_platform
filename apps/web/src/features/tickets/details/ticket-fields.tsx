import type { TicketDto, TicketFieldValueDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { FileChip } from '@/shared/ui';

function Value({ ticketId, field }: { ticketId: string; field: TicketFieldValueDto }) {
  const { t, i18n } = useTranslation('tickets');
  const ar = i18n.language === 'ar';
  if (field.kind === 'file') {
    return (
      <span className="flex flex-wrap gap-2">
        {field.files.map((f) => <FileChip key={f.id} file={{ name: f.name, contentType: f.contentType, previewPath: `/tickets/${ticketId}/attachments/${f.id}/preview`, downloadUrl: `/api/tickets/${ticketId}/attachments/${f.id}` }} />)}
      </span>
    );
  }
  if (field.kind === 'link') return <a href={field.value as string} target="_blank" rel="noreferrer noopener" dir="ltr" className="break-all text-link underline underline-offset-2">{field.value as string}</a>;
  if (field.kind === 'yes_no') return <>{t(field.value ? 'details.yes' : 'details.no')}</>;
  if (field.optionLabels.length > 0) return <>{field.optionLabels.map((o) => (ar ? o.ar : o.en)).join(ar ? '\u060C ' : ', ')}</>;
  return <span className="whitespace-pre-wrap break-words" dir={field.kind === 'number' || field.kind === 'date' ? 'ltr' : undefined}>{String(field.value)}</span>;
}

/** The type's own fields as the sender filled them (FR-295). */
export function TicketFieldFacts({ ticket }: { ticket: TicketDto }) {
  const { i18n } = useTranslation();
  const ar = i18n.language === 'ar';
  return ticket.fieldValues.map((f) => (
    <div key={f.fieldId}>
      <dt className="text-sm text-muted">{ar ? f.labelAr : f.labelEn}</dt>
      <dd className="text-base font-bold"><Value ticketId={ticket.id} field={f} /></dd>
    </div>
  ));
}
