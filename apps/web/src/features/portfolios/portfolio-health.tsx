import type { PortfolioStatsDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { HealthBar, type HealthPart } from '@/shared/ui';

/** The portfolio's health bar: a segment per state (on track, at risk, off track) sized by its project count, with a legend and a spoken summary. */
export function PortfolioHealthBar({ stats }: { stats: PortfolioStatsDto }) {
  const { t } = useTranslation('portfolios');
  const parts: HealthPart[] = [
    { key: 'on_track', label: t('healthOf.on_track'), value: stats.onTrack, tone: 'success' },
    { key: 'at_risk', label: t('healthOf.at_risk'), value: stats.atRisk, tone: 'warning' },
    { key: 'off_track', label: t('healthOf.off_track'), value: stats.offTrack, tone: 'danger' },
  ];
  const summary = parts.map((p) => `${p.label}: ${p.value}`).join(', ');
  return <HealthBar parts={parts} label={`${t('healthTitle')}: ${summary}`} />;
}
