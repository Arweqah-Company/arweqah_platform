import type { PortalRequestRowDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shared/ui';

/** Who holds a request, in words and in a colour: with the owner party (warning, it needs them), with the team (info), finished (success) or cancelled (neutral). */
export function HolderBadge({ request }: { request: Pick<PortalRequestRowDto, 'holder' | 'cancelled'> }) {
  const { t } = useTranslation('owner-portal');
  if (request.cancelled) return <Badge tone="neutral">{t('holder.cancelled')}</Badge>;
  if (request.holder === 'owner') return <Badge tone="warning">{t('holder.owner')}</Badge>;
  if (request.holder === 'team') return <Badge tone="info">{t('holder.team')}</Badge>;
  return <Badge tone="success">{t('holder.done')}</Badge>;
}
