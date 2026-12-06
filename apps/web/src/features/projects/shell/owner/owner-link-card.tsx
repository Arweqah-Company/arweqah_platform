import type { OwnerLinkDto } from '@arweqah-platform/shared';
import { Copy, Link2, Link2Off } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { formatDate } from '@/shared/lib/format-date';
import { Alert, Badge, Button, SectionCard } from '@/shared/ui';
import { useOwnerLinkCall } from '../../api';

const TONE = { none: 'neutral', active: 'success', disabled: 'danger', expired: 'warning' } as const;

/** Settings → owner party, card 1: the secret link (none, active, disabled or expired), copy it, create or disable it. */
export function OwnerLinkCard({ projectId, link, canManage }: { projectId: string; link: OwnerLinkDto; canManage: boolean }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const call = useOwnerLinkCall(projectId);
  const run = async (input: { create: true } | { disable: true }, done: string) => {
    try {
      await call.mutateAsync(input);
      toast.success(t(done));
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link.url ?? '');
      toast.success(t('owner.copied'));
    } catch {
      toast.error(t('owner.copyFailed'));
    }
  };
  const live = link.status === 'active';
  return (
    <SectionCard
      id="owner-link"
      title={t('owner.link.title')}
      action={<Badge tone={TONE[link.status]}>{t(`owner.link.statusOf.${link.status}`)}</Badge>}
    >
      <div className="grid gap-3 sm:col-span-2">
        {link.status === 'none' && <p className="text-sm text-muted">{t('owner.link.none')}</p>}
        {link.status === 'disabled' && <Alert tone="warning">{t('owner.link.disabledNote')}</Alert>}
        {link.status === 'expired' && <Alert tone="warning">{t('owner.link.expiredNote')}</Alert>}
        {live && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <input readOnly dir="ltr" aria-label={t('owner.link.address')} value={link.url ?? ''} onFocus={(e) => e.currentTarget.select()} className="min-h-11 min-w-0 flex-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-sm" />
              <Button variant="secondary" onClick={() => void copy()}><Copy className="size-4" aria-hidden />{t('owner.link.copy')}</Button>
            </div>
            <p className="text-sm text-muted">{t('owner.link.expires', { date: link.expiresOn ? formatDate(link.expiresOn) : '—' })} · {t('owner.link.access', { count: link.accessCount })}</p>
          </>
        )}
        {canManage && (
          <div className="flex flex-wrap gap-2">
            {live ? (
              <Button variant="danger" disabled={call.isPending} onClick={() => void run({ disable: true }, 'owner.link.disabledDone')}><Link2Off className="size-4" aria-hidden />{t('owner.link.disable')}</Button>
            ) : (
              <Button disabled={call.isPending} onClick={() => void run({ create: true }, 'owner.link.createdDone')}><Link2 className="size-4" aria-hidden />{t('owner.link.create')}</Button>
            )}
          </div>
        )}
      </div>
    </SectionCard>
  );
}
