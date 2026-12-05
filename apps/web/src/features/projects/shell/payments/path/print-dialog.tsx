import { Printer } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/shared/lib/format-date';
import { formatNumber } from '@/shared/lib/format-number';
import { printNode } from '@/shared/lib/print-node';
import { Alert, Button, Dialog, DialogFooter } from '@/shared/ui';
import { usePaymentDocument } from '../../../api';

type Kind = 'draft' | 'invoice';
const money = (n: number | null) => (n === null ? '—' : formatNumber(n));

function Document({ projectId, paymentId, kind, node }: { projectId: string; paymentId: string; kind: Kind; node: React.RefObject<HTMLDivElement | null> }) {
  const { t } = useTranslation('projects');
  const { data: doc } = usePaymentDocument(projectId, paymentId, kind);
  if (!doc) return <div role="status" className="h-48 animate-pulse rounded-2xl bg-neutral-50" />;
  const rows: [string, string][] = [[t('payments.path.docClient'), doc.client ?? '—'], [t('payments.path.docProject'), doc.projectName], [t('payments.pay.name'), doc.paymentName], [t('payments.path.docDate'), formatDate(doc.date)]];
  return (
    <div ref={node} className="relative rounded-2xl border border-neutral-200 bg-white p-6 text-ink">
      {kind === 'draft' && <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center text-7xl font-bold text-neutral-200/60">{t('payments.path.watermark')}</span>}
      <h3 className="relative font-heading text-xl font-bold">{t(kind === 'draft' ? 'payments.path.switchDraft' : 'payments.path.switchInvoice')} <span dir="ltr">{doc.number}</span></h3>
      <dl className="relative mt-3 grid grid-cols-2 gap-2 text-sm">{rows.map(([k, v]) => <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="font-bold">{v}</dd></div>)}</dl>
      <table className="relative mt-4 w-full text-sm"><thead><tr className="border-b border-neutral-200 text-start"><th className="py-1 text-start">{t('payments.path.docCode')}</th><th className="text-start">{t('payments.path.docDeliverable')}</th></tr></thead><tbody>{doc.deliverables.map((d) => <tr key={d.code} className="border-b border-neutral-200/70"><td className="py-1" dir="ltr">{d.code}</td><td>{d.name}</td></tr>)}</tbody></table>
      <dl className="relative mt-4 grid max-w-xs gap-1 text-sm ms-auto">
        <div className="flex justify-between"><dt>{t('payments.path.beforeTax')}</dt><dd dir="ltr">{money(doc.beforeTax)}</dd></div>
        <div className="flex justify-between"><dt>{t('payments.path.vat', { n: doc.vatPercent ?? 0 })}</dt><dd dir="ltr">{money(doc.vat)}</dd></div>
        <div className="flex justify-between border-t border-neutral-200 pt-1 font-bold"><dt>{t('payments.path.total')}</dt><dd dir="ltr">{money(doc.total)}</dd></div>
      </dl>
    </div>
  );
}

/** The preview of the draft or the invoice of one payment, with the switch between them and «Print». */
export function PrintDialog({ projectId, paymentId, initial, canDraft, canInvoice, onClose }: { projectId: string; paymentId: string; initial: Kind; canDraft: boolean; canInvoice: boolean; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const [kind, setKind] = useState<Kind>(initial);
  const node = useRef<HTMLDivElement>(null);
  return (
    <Dialog open wide onOpenChange={(o) => !o && onClose()} title={t('payments.path.printTitle')}>
      <div className="grid gap-3">
        <Alert tone="info">{t('payments.path.printNote')}</Alert>
        <div className="flex gap-2" role="group" aria-label={t('payments.path.printTitle')}>
          {canInvoice && <Button size="sm" variant={kind === 'invoice' ? 'primary' : 'secondary'} aria-pressed={kind === 'invoice'} onClick={() => setKind('invoice')}>{t('payments.path.switchInvoice')}</Button>}
          {canDraft && <Button size="sm" variant={kind === 'draft' ? 'primary' : 'secondary'} aria-pressed={kind === 'draft'} onClick={() => setKind('draft')}>{t('payments.path.switchDraft')}</Button>}
        </div>
        <Document projectId={projectId} paymentId={paymentId} kind={kind} node={node} />
      </div>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{t('payments.change.close')}</Button>
        <Button onClick={() => node.current && printNode(node.current)}><Printer className="size-4" aria-hidden />{t('payments.path.print')}</Button>
      </DialogFooter>
    </Dialog>
  );
}
