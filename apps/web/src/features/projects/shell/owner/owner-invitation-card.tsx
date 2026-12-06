import type { OwnerInvitationDto } from '@arweqah-platform/shared';
import { Send } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDateTime } from '@/shared/lib/format-date';
import { Badge, Button, DataTable, SectionCard, type Column } from '@/shared/ui';
import { useOwnerInvitations } from '../../api';
import { InvitationDialog } from './invitation-dialog';

const TONE = { sent: 'success', partial: 'warning', failed: 'danger' } as const;

/** The fourth card of the owner tab: the invitations sent so far (who, when, with a separate password or not) and the button that opens the invitation window. Needs the invitation key. */
export function OwnerInvitationCard({ projectId, canSend }: { projectId: string; canSend: boolean }) {
  const { t, i18n } = useTranslation('projects');
  const list = useOwnerInvitations(projectId, canSend);
  const [open, setOpen] = useState(false);
  if (!canSend) return null;
  const columns: Column<OwnerInvitationDto>[] = [
    { header: t('owner.invite.sentAt'), cell: (r) => <bdi dir="ltr">{formatDateTime(r.sentAt)}</bdi> },
    { header: t('owner.invite.by'), cell: (r) => (i18n.language === 'ar' ? r.sentByNameAr : r.sentByNameEn) ?? r.sentByNameAr ?? '—' },
    { header: t('owner.invite.recipients'), cell: (r) => r.recipients.map((p) => p.name).join(', ') },
    { header: t('owner.invite.password'), cell: (r) => (r.separatePassword ? t('owner.invite.apart') : t('owner.invite.together')) },
    { header: t('owner.invite.status'), cell: (r) => <Badge tone={TONE[r.status]}>{t(`owner.invite.statuses.${r.status}`)}</Badge> },
  ];
  return (
    <SectionCard id="owner-invitation" title={t('owner.invite.cardTitle')} description={t('owner.invite.cardHint')} action={<Button onClick={() => setOpen(true)}><Send className="size-4" aria-hidden />{t('owner.invite.send')}</Button>}>
      <DataTable caption={t('owner.invite.cardTitle')} columns={columns} rows={list.data} rowKey={(r) => r.id} isLoading={list.isPending} error={list.error} empty={<p className="p-4 text-sm text-muted">{t('owner.invite.none')}</p>} />
      {open && <InvitationDialog projectId={projectId} onClose={() => setOpen(false)} />}
    </SectionCard>
  );
}
