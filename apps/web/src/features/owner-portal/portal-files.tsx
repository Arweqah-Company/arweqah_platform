import type { PortalFilesDto } from '@arweqah-platform/shared';
import { FolderOpen } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/shared/lib/format-date';
import { DataTable, EmptyState, type Column } from '@/shared/ui';
import { portalFileUrl, usePortalFiles } from './api';

type Entry = PortalFilesDto['entries'][number];

/** The project's files and links the manager shared; a file downloads through the portal's own door. */
export function PortalFiles({ token }: { token: string }) {
  const { t } = useTranslation('owner-portal');
  const files = usePortalFiles(token);
  const columns: Column<Entry>[] = [
    { header: t('files.name'), cell: (e) => (e.kind === 'link' && e.url ? <a className="text-link underline" href={e.url} target="_blank" rel="noopener noreferrer">{e.name}</a> : <a className="text-link underline" href={portalFileUrl(token, `files/${e.id}/content`)}>{e.name}</a>) },
    { header: t('files.kind'), cell: (e) => t(`files.kinds.${e.kind}`) },
    { header: t('files.added'), cell: (e) => formatDate(e.addedAt) },
  ];
  return <DataTable caption={t('files.title')} columns={columns} rows={files.data?.entries} rowKey={(e) => e.id} isLoading={files.isPending} error={files.error} empty={<EmptyState icon={FolderOpen} title={t('files.empty')} />} />;
}
