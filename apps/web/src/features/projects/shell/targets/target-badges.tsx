import type { TargetKind, TargetWorkStatus } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { Badge, ProgressBar } from '@/shared/ui';
import { formatNumber } from '@/shared/lib/format-number';
import { STATUS_TONE } from './targets-model';

export function KindBadge({ kind }: { kind: TargetKind }) {
  const { t } = useTranslation('projects');
  return <Badge tone={kind === 'main' ? 'info' : 'neutral'}>{t(`targets.kind.${kind}`)}</Badge>;
}

export function StatusBadge({ status }: { status: TargetWorkStatus }) {
  const { t } = useTranslation('projects');
  return <Badge tone={STATUS_TONE[status]}>{t(`targets.status.${status}`)}</Badge>;
}

/** «X of Y unit» with its bar and percent: the achieved value of a target. */
export function Achieved({ achieved, target, unit, percent }: { achieved: number; target: number; unit: string; percent: number }) {
  const { t } = useTranslation('projects');
  return (
    <span className="flex min-w-40 flex-col gap-1">
      <span className="text-sm"><b>{formatNumber(achieved)}</b> {t('targets.of')} <b>{formatNumber(target)}</b> {unit}</span>
      <span className="flex items-center gap-2"><ProgressBar value={percent} label={t('targets.progress')} className="w-28" /><span className="text-xs text-muted" dir="ltr">{percent}%</span></span>
    </span>
  );
}
