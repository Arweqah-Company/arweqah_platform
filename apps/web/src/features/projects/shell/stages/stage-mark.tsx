import type { StageItemState } from '@arweqah-platform/shared';
import { Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shared/ui';

/** The state of an item in words (never color alone): complete, skipped, locked or waiting. */
export function StageMark({ state }: { state: StageItemState }) {
  const { t } = useTranslation('projects');
  if (state === 'done') return <Badge tone="success">{t('stages.state.done')}</Badge>;
  if (state === 'skipped') return <Badge tone="neutral">{t('stages.state.skipped')}</Badge>;
  if (state === 'locked') return <Badge tone="neutral"><Lock className="size-3" aria-hidden />{t('stages.state.locked')}</Badge>;
  return <Badge tone="warning">{t('stages.state.todo')}</Badge>;
}
