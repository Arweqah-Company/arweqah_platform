import { AUDIT_DELETE_LIMIT, AUDIT_PROTECTED_ACTIONS, CorePermission, type AuditLogDto, type DeleteAuditEntriesResultDto } from '@arweqah-platform/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { apiClient } from '@/core/api/api-client';
import { Can, usePermissions } from '@/core/permissions/can';
import { errorMessage } from '@/shared/lib/error-message';
import { Alert, Button, ConfirmDialog, RowAction } from '@/shared/ui';
import { TrashBin } from '@/shared/ui/trash-bin-icon';

/** Entries that record a deletion or a broken chain are kept: they take no box and no delete icon (FR-246). */
export const isDeletable = (entry: AuditLogDto): boolean => !AUDIT_PROTECTED_ACTIONS.includes(entry.action);

/** The ticks of the audit table: ids across pages, never more than one request takes (AUDIT_DELETE_LIMIT), cleared when the list changes. */
export function useAuditSelection() {
  const { t } = useTranslation('audit');
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const canDelete = usePermissions().can(CorePermission.AuditDelete);
  const change = (next: ReadonlySet<string>) => {
    if (next.size > AUDIT_DELETE_LIMIT) return void toast.warning(t('delete.limit', { max: AUDIT_DELETE_LIMIT }));
    setSelected(next);
  };
  /** What the table takes: boxes only for whoever may delete, and none on the protected entries. */
  const table = canDelete ? { selected, onChange: change, selectable: isDeletable } : undefined;
  return { selected, setSelected, clear: () => setSelected((now) => (now.size === 0 ? now : new Set())), table };
}
export type AuditSelection = ReturnType<typeof useAuditSelection>;

/** What the table takes: while a new search loads it still shows the old rows, and those get no boxes (an entry the new search hides must not be ticked). */
export function tableSelection(selection: AuditSelection, loadingNew: boolean) {
  const table = selection.table;
  return table && { ...table, selectable: (entry: AuditLogDto) => !loadingNew && table.selectable(entry) };
}

/** Deleting for good: one entry (DELETE) or the ticked ones (POST); the table refreshes after. */
function useDeleteEntries() {
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: ['audit'] });
  const one = useMutation({ mutationFn: (id: string) => apiClient.request<void>(`/audit-logs/${id}`, { method: 'DELETE' }), onSuccess: refresh });
  const many = useMutation({ mutationFn: (ids: string[]) => apiClient.post<DeleteAuditEntriesResultDto>('/audit-logs/delete', { ids }), onSuccess: refresh });
  return { one, many };
}

/** The words every deletion shows before it happens: it is for good, it is recorded, and the data can be exported first. */
function Warning() {
  const { t } = useTranslation('audit');
  return (
    <Alert tone="warning">
      <span className="flex items-start gap-2"><TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /><span>{t('delete.warning')}</span></span>
    </Alert>
  );
}

/** The trash icon on a row: asks first, then deletes this one entry for good. */
export function AuditRowDelete({ entry }: { entry: AuditLogDto }) {
  const { t } = useTranslation('audit');
  const { t: tc } = useTranslation();
  const { one } = useDeleteEntries();
  const [open, setOpen] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  if (!isDeletable(entry)) return null;
  const confirm = async () => {
    setFailure(null);
    try {
      await one.mutateAsync(entry.id);
      toast.success(t('delete.doneOne'));
      setOpen(false);
    } catch (error) {
      setFailure(errorMessage(tc, error));
    }
  };
  const toggle = (value: boolean) => { setFailure(null); setOpen(value); };
  return (
    <Can permission={CorePermission.AuditDelete}>
      <RowAction label={t('delete.row')} icon={TrashBin} danger onClick={() => toggle(true)} />
      <ConfirmDialog open={open} onOpenChange={toggle} tone="danger" busy={one.isPending} title={t('delete.titleOne')} description={t('delete.descriptionOne')} confirmLabel={t('delete.confirm')} onConfirm={confirm}>
        <Warning />
        {failure && <Alert tone="danger">{failure}</Alert>}
      </ConfirmDialog>
    </Can>
  );
}

/** The bar over the table while entries are ticked: delete them for good after a warning that makes the person type how many. */
export function AuditDeleteBar({ selection }: { selection: AuditSelection }) {
  const { t } = useTranslation('audit');
  const { t: tc } = useTranslation();
  const { many } = useDeleteEntries();
  const [open, setOpen] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const count = selection.selected.size;
  if (!usePermissions().can(CorePermission.AuditDelete) || count === 0) return null;
  const toggle = (value: boolean) => { setFailure(null); setOpen(value); };
  const confirm = async () => {
    setFailure(null);
    try {
      const result = await many.mutateAsync([...selection.selected]);
      toast.success(t('delete.done', { count: result.deleted }));
      if (result.kept > 0) toast.warning(t('delete.kept', { count: result.kept }));
      selection.clear();
      setOpen(false);
    } catch (error) {
      setFailure(errorMessage(tc, error));
    }
  };
  return (
    <div role="region" aria-label={t('delete.barLabel')} className="mb-3 flex flex-wrap items-center gap-3 rounded-2xl border border-danger-text/30 bg-danger-50 px-4 py-2 text-sm">
      <span role="status">{t('delete.selected', { count })}</span>
      <Button size="sm" variant="danger" onClick={() => toggle(true)}><TrashBin className="size-4" aria-hidden />{t('delete.selectedButton')}</Button>
      <Button size="sm" variant="ghost" onClick={selection.clear}>{t('delete.clear')}</Button>
      <ConfirmDialog
        open={open}
        onOpenChange={toggle}
        tone="danger"
        busy={many.isPending}
        title={t('delete.titleMany', { count })}
        description={t('delete.descriptionMany', { count })}
        confirmLabel={t('delete.confirm')}
        requireText={{ expected: String(count), label: t('delete.typeCount', { count }) }}
        onConfirm={confirm}
      >
        <Warning />
        {failure && <Alert tone="danger">{failure}</Alert>}
      </ConfirmDialog>
    </div>
  );
}
