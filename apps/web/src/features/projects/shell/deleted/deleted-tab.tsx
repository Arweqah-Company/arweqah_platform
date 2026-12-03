import type { DeletedItemDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { formatDateTime } from '@/shared/lib/format-date';
import { Alert, Button, DataTable, type Column } from '@/shared/ui';
import { useDeletedItems, useRestoreItem } from '../../api';
import { useProjectKeys } from '../project-access';
import { useTableView } from '../use-table-view';
import { PROJECT_KEYS } from '../project-keys';

/** Settings → «Deleted items»: what was deleted from the project (item, section, who, when) with a «Restore» button for whoever holds the restore key; «No deleted items.» when empty. */
export function DeletedTab({ projectId }: { projectId: string }) {
  const { t, i18n } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(projectId);
  const tableView = useTableView();
  const items = useDeletedItems(projectId, true);
  const restore = useRestoreItem(projectId);
  const who = (d: DeletedItemDto) => (i18n.language === 'ar' ? d.deletedByNameAr : d.deletedByNameEn) || d.deletedByNameAr || '—';
  const run = async (d: DeletedItemDto) => {
    try {
      await restore.mutateAsync({ kind: d.kind, id: d.id });
      toast.success(t('deletedTab.restored', { name: d.name }));
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  const columns: Column<DeletedItemDto>[] = [
    { id: 'item', header: t('deletedTab.item'), cell: (d) => <span dir="auto">{d.name}</span> },
    { id: 'section', header: t('deletedTab.section'), cell: (d) => t(`shell.tab.${d.section}`) },
    { id: 'by', header: t('deletedTab.by'), cell: who },
    { id: 'at', header: t('deletedTab.at'), cell: (d) => <span dir="ltr" className="text-sm">{formatDateTime(d.deletedAt)}</span> },
  ];
  return (
    <section aria-label={t('settings.tab.deleted')} className="flex flex-col gap-4 rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm shadow-ink/5">
      <h2 className="text-lg font-bold">{t('settings.tab.deleted')}</h2>
      <DataTable<DeletedItemDto> caption={t('settings.tab.deleted')} view={tableView} rows={items.data} isLoading={items.isPending} error={items.error} empty={t('deletedTab.empty')} rowKey={(d) => `${d.kind}:${d.id}`} columns={columns} actions={(d) => (can(PROJECT_KEYS.restore) ? <Button variant="secondary" size="sm" disabled={restore.isPending} onClick={() => run(d)}>{t('deletedTab.restore')}</Button> : null)} />
      <Alert tone="info">{t('deletedTab.note')}</Alert>
    </section>
  );
}
