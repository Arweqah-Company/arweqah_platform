import type { StakeholderDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shared/ui';

/** The access of a stakeholder in words. The owner link is built with the owner portal, so a person who has access reads «link disabled» until then (the plan's wording for a link that is off). */
export function AccessBadge({ access, locked = false }: { access: StakeholderDto['access']; locked?: boolean }) {
  const { t } = useTranslation('projects');
  if (locked) return <Badge tone="danger">{t('stake.access.locked')}</Badge>;
  if (access === 'on') return <Badge tone="warning">{t('stake.access.linkOff')}</Badge>;
  if (access === 'off') return <Badge tone="danger">{t('stake.access.off')}</Badge>;
  return <Badge tone="neutral">{t('stake.access.none')}</Badge>;
}
