import type { ProjectContractPageDto } from '@arweqah-platform/shared';
import { PenLine, Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/shared/lib/format-date';
import { Badge, Button, SectionCard } from '@/shared/ui';

function Facts({ page }: { page: ProjectContractPageDto }) {
  const { t } = useTranslation('projects');
  const c = page.contract;
  if (!c) return null;
  const rows: [string, string][] = [
    [t('contractNo'), c.contractNo],
    [t('signedOn'), c.signedOn ? formatDate(c.signedOn) : '—'],
    [t('payments.duration'), page.months === null ? '—' : t('payments.months', { n: page.months })],
    [t('payments.owner'), page.client ?? '—'],
    [t('party'), c.party ?? '—'],
    [t('ourRole'), t(`ourRoleOf.${c.ourRole}`)],
    [t('vatPercent'), c.vatPercent === null ? '—' : `${c.vatPercent}%`],
  ];
  return <dl className="grid gap-3 sm:col-span-2 text-sm sm:grid-cols-2 lg:grid-cols-4">{rows.map(([label, value]) => <div key={label}><dt className="text-xs text-muted">{label}</dt><dd className="font-medium" dir="auto">{value}</dd></div>)}</dl>;
}

/** The contract card: its number, signing date, duration, the owner party, the contracting party, our role and the tax rate; or «no contract yet» with the add button. */
export function ContractCard({ page, canAdd, canEdit, onOpen }: { page: ProjectContractPageDto; canAdd: boolean; canEdit: boolean; onOpen: () => void }) {
  const { t } = useTranslation('projects');
  const exists = !!page.contract;
  const button: ReactNode = (exists ? canEdit : canAdd) ? (
    <Button variant={exists ? 'secondary' : 'primary'} size="sm" onClick={onOpen}>{exists ? <PenLine className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}{t(exists ? 'payments.editContract' : 'payments.addContract')}</Button>
  ) : null;
  return (
    <SectionCard id="project-contract-card" title={t('payments.contract')} action={<span className="flex items-center gap-2">{!exists && <Badge tone="warning">{t('payments.notAdded')}</Badge>}{button}</span>}>
      {exists ? <Facts page={page} /> : <p className="text-sm text-muted sm:col-span-2">{t('payments.noContract')}</p>}
    </SectionCard>
  );
}
