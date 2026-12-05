import type { PaymentForecastMonth } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '@/shared/lib/format-number';
import { Badge, SectionCard } from '@/shared/ui';

const COLUMN = 100;
const BAR = 38;
const HEIGHT = 100;
const barHeight = (value: number, top: number) => Math.max(2, (value / top) * HEIGHT);

/** «Collection forecast by month»: one column per month with two bars side by side, the planned (by due date) and the expected (a late payment moves on), as tall as the biggest value allows; the columns share the width equally. */
export function PaymentsForecast({ months }: { months: PaymentForecastMonth[] }) {
  const { t } = useTranslation('projects');
  const top = Math.max(1, ...months.flatMap((m) => [m.planned, m.expected]));
  return (
    <SectionCard id="project-payments-forecast" title={t('payments.forecast.title')} action={<span className="flex items-center gap-2"><Badge tone="info">{t('payments.forecast.planned')}</Badge><Badge tone="warning">{t('payments.forecast.expected')}</Badge></span>}>
      <div className="sm:col-span-2" dir="ltr">
        <svg role="img" aria-label={t('payments.forecast.title')} viewBox={`0 0 ${months.length * COLUMN} ${HEIGHT}`} preserveAspectRatio="none" className="h-36 w-full">
          {months.map((m, i) => (
            <g key={m.month} transform={`translate(${i * COLUMN} 0)`}>
              <title>{`${m.month} · ${t('payments.forecast.planned')} ${formatNumber(m.planned)} · ${t('payments.forecast.expected')} ${formatNumber(m.expected)}`}</title>
              <rect x={(COLUMN - 2 * BAR - 3) / 2} y={HEIGHT - barHeight(m.planned, top)} width={BAR} height={barHeight(m.planned, top)} rx={4} className="fill-petrol-800" />
              <rect x={(COLUMN - 2 * BAR - 3) / 2 + BAR + 3} y={HEIGHT - barHeight(m.expected, top)} width={BAR} height={barHeight(m.expected, top)} rx={4} className="fill-orange-500" />
            </g>
          ))}
        </svg>
        <div className="mt-1 flex">{months.map((m) => <span key={m.month} className="flex-1 text-center text-xs text-muted">{m.month}</span>)}</div>
      </div>
      <p className="text-sm text-muted sm:col-span-2">{t('payments.forecast.note')}</p>
    </SectionCard>
  );
}
