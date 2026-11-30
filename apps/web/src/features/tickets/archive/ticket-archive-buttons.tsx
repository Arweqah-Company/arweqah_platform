import { CorePermission, formatTicketNumber, type ArchiveClosedInput, type TicketDto, type TicketListItemDto, type TicketsPageDto, type TicketTab } from '@arweqah-platform/shared';
import { useQuery } from '@tanstack/react-query';
import { Archive, ArchiveRestore } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { apiClient } from '@/core/api/api-client';
import { Can } from '@/core/permissions/can';
import { errorMessage } from '@/shared/lib/error-message';
import { Button, ConfirmDialog, RowAction } from '@/shared/ui';
import { useArchiveClosed, useArchiveTicket, useRestoreTicket } from '../api';

/** The tab and filters «Archive closed» takes (the ticked tickets are another way, see ArchiveSelectedBar). */
export type ArchiveScope = Omit<ArchiveClosedInput, 'ids'>;

/** What the list shows narrows what «Archive the closed ones» takes: its tab, its search and the filters that apply to closed tickets. */
export function archiveScope(tab: TicketTab, params: Record<string, string | number | boolean | undefined>): ArchiveScope {
  const text = (key: string) => (typeof params[key] === 'string' && params[key] ? (params[key] as string) : undefined);
  return { tab, deskId: text('deskId'), typeId: text('typeId'), assigneeId: text('assigneeId'), search: text('search') };
}

/** «Archive the closed ones»: hides from the person's lists every closed ticket the list shows now, after a confirmation that says how many (FR-233). */
export function ArchiveClosedButton({ scope }: { scope: ArchiveScope }) {
  const { t } = useTranslation('tickets');
  const { t: tc } = useTranslation();
  const [open, setOpen] = useState(false);
  const archive = useArchiveClosed();
  const count = useQuery({ queryKey: ['tickets', 'closed-count', scope], enabled: open, queryFn: () => apiClient.get<TicketsPageDto>('/tickets', { ...scope, status: 'closed', page: 1, pageSize: 1 }) });
  const total = count.data?.total;
  const confirm = async () => {
    try {
      const result = await archive.mutateAsync(scope);
      toast.success(t('archive.done', { count: result.archived }));
      setOpen(false);
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <Can permission={CorePermission.TicketsArchive}>
      <Button variant="secondary" onClick={() => setOpen(true)}><Archive className="size-4" aria-hidden />{t('archive.closedButton')}</Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        busy={archive.isPending || total === undefined}
        title={t('archive.confirmTitle')}
        description={total === 0 ? t('archive.nothing') : t('archive.confirmDescription', { count: total ?? 0 })}
        confirmLabel={t('archive.closedButton')}
        onConfirm={confirm}
      />
    </Can>
  );
}

/** Archive and restore of one ticket, each with its toast: the row icon and the ticket page's button use the same pair (FR-233). */
function useArchiveActions(ticketId: string) {
  const { t: tc } = useTranslation();
  const archive = useArchiveTicket(ticketId);
  const restore = useRestoreTicket(ticketId);
  const run = async (action: typeof archive | typeof restore, done: string) => {
    try {
      await action.mutateAsync(undefined as never);
      toast.success(done);
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return { archive, restore, run };
}

/** The icon on a row: archive a closed ticket, or (in the archive) take it back. */
export function TicketRowArchive({ ticket, archived }: { ticket: TicketListItemDto; archived: boolean }) {
  const { t } = useTranslation('tickets');
  const { archive, restore, run } = useArchiveActions(ticket.id);
  if (archived) return !ticket.canArchive ? null : <Can permission={CorePermission.TicketsRestore}><RowAction label={t('archive.restore')} icon={ArchiveRestore} disabled={restore.isPending} onClick={() => void run(restore, t('archive.restored', { number: formatTicketNumber(ticket.number) }))} /></Can>;
  if (!ticket.canArchive) return null; // the API says: a closed ticket the person's archive key reaches
  return <Can permission={CorePermission.TicketsArchive}><RowAction label={t('archive.archive')} icon={Archive} disabled={archive.isPending} onClick={() => void run(archive, t('archive.archived', { number: formatTicketNumber(ticket.number) }))} /></Can>;
}

/** On the ticket's page: archive a closed ticket, or take it back from the archive. */
export function TicketPageArchive({ ticket }: { ticket: TicketDto }) {
  const { t } = useTranslation('tickets');
  const { archive, restore, run } = useArchiveActions(ticket.id);
  if (!ticket.canArchive) return null;
  if (ticket.archived) return <Can permission={CorePermission.TicketsRestore}><div><Button variant="secondary" disabled={restore.isPending} onClick={() => void run(restore, t('archive.restoredOne'))}><ArchiveRestore className="size-4" aria-hidden />{t('archive.restore')}</Button></div></Can>;
  return <Can permission={CorePermission.TicketsArchive}><div><Button variant="secondary" disabled={archive.isPending} onClick={() => void run(archive, t('archive.archivedOne'))}><Archive className="size-4" aria-hidden />{t('archive.archive')}</Button></div></Can>;
}

/** The page header's two archive buttons: open / close the person's archive (its own key), and archive the closed ones of the current list (not inside the archive). */
export function ArchiveHeaderButtons({ archived, onToggle, scope }: { archived: boolean; onToggle: () => void; scope: ArchiveScope }) {
  const { t } = useTranslation('tickets');
  return (
    <>
      <Can permission={CorePermission.TicketsArchiveView}>
        <Button variant="secondary" aria-pressed={archived} onClick={onToggle}><Archive className="size-4" aria-hidden />{archived ? t('archive.backToActive') : t('archive.show')}</Button>
      </Can>
      {!archived && <ArchiveClosedButton scope={scope} />}
    </>
  );
}

/** What is ticked in the list or on the board, to archive together (FR-244). Only closed tickets the person's archive key reaches take a box. */
export function useTicketSelection() {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string) =>
    setSelected((now) => {
      const next = new Set(now);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  return { selected, setSelected, clear: () => setSelected(new Set()), toggle };
}
export type TicketSelection = ReturnType<typeof useTicketSelection>;

/** The bar over the list while tickets are ticked: archive all of them at once, or clear the ticks (FR-244). */
export function ArchiveSelectedBar({ selection, tab }: { selection: TicketSelection; tab: TicketTab }) {
  const { t } = useTranslation('tickets');
  const { t: tc } = useTranslation();
  const archive = useArchiveClosed();
  const count = selection.selected.size;
  if (count === 0) return null;
  const run = async () => {
    try {
      const result = await archive.mutateAsync({ tab, ids: [...selection.selected] });
      toast.success(t('archive.done', { count: result.archived }));
      selection.clear();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <div role="region" aria-label={t('archive.selectedBar')} className="mb-3 flex flex-wrap items-center gap-3 rounded-2xl border border-link/30 bg-petrol-50 px-4 py-2 text-sm">
      <span role="status">{t('archive.selected', { count })}</span>
      <Can permission={CorePermission.TicketsArchive}><Button size="sm" disabled={archive.isPending} onClick={() => void run()}><Archive className="size-4" aria-hidden />{t('archive.archiveSelected')}</Button></Can>
      <Button size="sm" variant="ghost" onClick={selection.clear}>{t('archive.clearSelection')}</Button>
    </div>
  );
}
