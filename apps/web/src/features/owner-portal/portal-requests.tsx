import type { PortalRequestDto, PortalRequestRowDto } from '@arweqah-platform/shared';
import { projectRequestCode } from '@arweqah-platform/shared';
import { Inbox } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDateTime } from '@/shared/lib/format-date';
import { Badge, DataTable, DetailsDialog, EmptyState, SectionCard, type Column } from '@/shared/ui';
import { portalFileUrl, usePortalRequest, usePortalRequests, usePortalSummary } from './api';
import { PortalConversation } from './portal-conversation';
import { NewRequestButton } from './portal-new-request';
import { RequestActions } from './portal-request-actions';
import { HolderBadge } from './portal-status';

function RequestExtras({ token, request: r, onDone }: { token: string; request: PortalRequestDto; onDone: () => void }) {
  const { t } = useTranslation('owner-portal');
  return (
    <>
      {r.files.length > 0 && <ul className="mt-4 grid gap-2">{r.files.map((f) => <li key={f.id}><a className="text-link underline" href={portalFileUrl(token, `requests/${r.id}/files/${f.id}/content`)}>{f.name}</a></li>)}</ul>}
      {r.actions.length > 0 && <ol className="mt-4 grid gap-1 text-sm text-muted" aria-label={t('requests.history')}>{r.actions.map((a) => <li key={a.id}>{formatDateTime(a.at)} · {t(`requests.actions.${a.action}`, { defaultValue: a.action })} · {t(`requests.side.${a.side}`)}{a.recordedVia ? ` · ${t('requests.recordedByTeam', { via: t(`requests.via.${a.recordedVia}`, { defaultValue: a.recordedVia }) })}` : ''}</li>)}</ol>}
      <RequestActions token={token} request={r} onDone={onDone} />
      <PortalConversation token={token} requestId={r.id} />
    </>
  );
}

function RequestDetails({ token, id, onClose }: { token: string; id: string; onClose: () => void }) {
  const { t } = useTranslation('owner-portal');
  const request = usePortalRequest(token, id);
  const r = request.data;
  return (
    <DetailsDialog title={r ? `${projectRequestCode(r.seq)} · ${r.title}` : t('requests.title')} onClose={onClose} rows={r ? [[t('requests.type'), t(`requests.types.${r.type}`)], [t('requests.holder'), <HolderBadge key="h" request={r} />], [t('requests.due'), formatDateTime(r.dueAt)], [t('requests.description'), r.description || '—']] : []}>
      {r && <RequestExtras token={token} request={r} onDone={onClose} />}
      {request.error && <p className="text-sm text-danger-text">{t('unavailable')}</p>}
    </DetailsDialog>
  );
}

/** The shared requests, newest first; a click on a row opens it. */
export function PortalRequests({ token }: { token: string }) {
  const { t } = useTranslation('owner-portal');
  const list = usePortalRequests(token);
  const [open, setOpen] = useState<string | null>(null);
  const canStart = usePortalSummary(token).data?.allowRequests ?? false;
  const columns: Column<PortalRequestRowDto>[] = [
    { header: t('requests.number'), cell: (r) => <bdi dir="ltr">{projectRequestCode(r.seq)}</bdi> },
    { header: t('requests.title'), cell: (r) => <span className="inline-flex flex-wrap items-center gap-2">{r.title}{r.unread && <Badge tone="info">{t('requests.new')}</Badge>}</span> },
    { header: t('requests.type'), cell: (r) => t(`requests.types.${r.type}`) },
    { header: t('requests.holder'), cell: (r) => <HolderBadge request={r} /> },
    { header: t('requests.due'), cell: (r) => formatDateTime(r.dueAt) },
  ];
  return (
    <SectionCard id="portal-requests" title={t('requests.title')} action={canStart ? <NewRequestButton token={token} /> : undefined}>
      <div className="sm:col-span-2"><DataTable caption={t('requests.title')} columns={columns} rows={list.data} rowKey={(r) => r.id} isLoading={list.isPending} error={list.error} onRowClick={(r) => setOpen(r.id)} empty={<EmptyState icon={Inbox} title={t('requests.empty')} />} /></div>
      {open && <RequestDetails token={token} id={open} onClose={() => setOpen(null)} />}
    </SectionCard>
  );
}
