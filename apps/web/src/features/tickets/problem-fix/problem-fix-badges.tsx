import type { ProblemFixMode, ProblemFixStatus } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shared/ui';
import { isActive } from './stages';

type Tone = 'neutral' | 'info' | 'warning' | 'danger' | 'success';

const STATUS_TONE: Record<string, Tone> = { completed: 'success', completed_with_warning: 'warning', needs_human: 'warning', live_deploy_failed: 'danger', failed: 'danger', cancelled: 'neutral' };
const MODE_TONE: Record<ProblemFixMode, Tone> = { dry_run: 'neutral', dev_only: 'info', dev_and_live: 'warning' };

/** The state of a run in words (a run that works is blue, one that ended well green, one that needs a person yellow, one that broke red). */
export function FixStatusBadge({ status }: { status: ProblemFixStatus }) {
  const { t } = useTranslation('tickets');
  return <Badge tone={isActive(status) ? 'info' : (STATUS_TONE[status] ?? 'neutral')}>{t(`fix.status.${status}`)}</Badge>;
}

/** How far the run was allowed to go. */
export function FixModeBadge({ mode }: { mode: ProblemFixMode }) {
  const { t } = useTranslation('tickets');
  return <Badge tone={MODE_TONE[mode]}>{t(`fix.mode.${mode}.name`)}</Badge>;
}
