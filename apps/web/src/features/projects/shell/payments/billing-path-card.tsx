import { INVOICE_STAGES, type InvoiceSettingsDto } from '@arweqah-platform/shared';
import { PenLine } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { formatDate } from '@/shared/lib/format-date';
import { Badge, Button, SectionCard } from '@/shared/ui';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';

/** The billing path on the contract tab: the five stages in the order set for this project, and its periods; the order is changed in the project settings. */
export function BillingPathCard({ projectId, billing }: { projectId: string; billing: InvoiceSettingsDto }) {
  const { t, i18n } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const stages = billing.stageOrder.flatMap((id) => INVOICE_STAGES.filter((s) => s.id === id));
  const set = can(PROJECT_KEYS.invoicePath) ? <Button asChild variant="secondary" size="sm"><Link to={`/projects/${projectId}/settings?tab=invoice`}><PenLine className="size-4" aria-hidden />{t('payments.billing.set')}</Link></Button> : null;
  return (
    <SectionCard id="project-billing-path" title={t('payments.billing.title')} action={<span className="flex items-center gap-2">{billing.effectiveFrom && <Badge tone="neutral">{t('payments.billing.from', { date: formatDate(billing.effectiveFrom) })}</Badge>}{set}</span>}>
      <ol className="flex flex-wrap gap-2 sm:col-span-2">{stages.map((s, i) => <li key={s.id}><Badge tone={i === 0 ? 'info' : 'neutral'}>{i + 1}. {s[lang]}</Badge></li>)}</ol>
      <p className="text-sm text-muted sm:col-span-2">{t('payments.billing.note', { days: billing.issueDays, alert: billing.certAlertDays })}</p>
    </SectionCard>
  );
}
