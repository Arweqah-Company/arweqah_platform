import type { OverviewDocumentDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '@/shared/lib/format-number';
import { Badge } from '@/shared/ui';
import { OverviewCard } from './overview-card';

/** «Main documents»: the five documents in the owner's order, each with «N files» or «Missing», and the link to all files. */
export function OverviewDocumentsCard({ projectId, documents }: { projectId: string; documents: OverviewDocumentDto[] }) {
  const { t } = useTranslation('projects');
  return (
    <OverviewCard title={t('overview.documents.title')} to={`/projects/${projectId}/files`} linkLabel={t('overview.documents.all')} tour="overview-documents">
      <ul className="flex flex-col gap-1">
        {documents.map((d) => (
          <li key={d.code} className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm">
            <span><span dir="ltr" className="text-muted">{d.code}</span> {d.name}</span>
            <Badge tone={d.files > 0 ? 'success' : 'warning'}>{d.files > 0 ? t('overview.documents.files', { n: formatNumber(d.files) }) : t('overview.documents.missing')}</Badge>
          </li>
        ))}
      </ul>
    </OverviewCard>
  );
}
