import type { PaymentForecastMonth } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '@/shared/lib/format-number';
import { Badge, SectionCard } from '@/shared/ui';

/** «Collection forecast by month»: for each month two bars, the planned (by due date) and the expected (a late payment moves on); heights are relative to the biggest. */
export function PaymentsForecast({ months }: { months: PaymentForecastMonth[] }) {
  const { t } = useTranslation('projects');
  const top = Math.max(1, ...months.flatMap((m) => [m.planned, m.expected]));
  return (
    <SectionCard id="project-payments-forecast" title={t('payments.forecast.title')} action={<span className="flex items-center gap-2"><Badge tone="info">{t('payments.forecast.planned')}</Badge><Badge tone="warning">{t('payments.forecast.expected')}</Badge></span>}>
      <div className="overflow-x-auto sm:col-span-2" dir="ltr">
        <svg role="img" aria-label={t('payments.forecast.title')} viewBox={`0 0 ${months.length * 48} 130`} className="mx-auto h-40 max-w-full" width={months.length * 48} height={130}>
          {months.map((m, i) => (
            <g key={m.month} transform={`translate(${i * 48} 0)`}>
              <title>{`${m.month} · ${t('payments.forecast.planned')} ${formatNumber(m.planned)} · ${t('payments.forecast.expected')} ${formatNumber(m.expected)}`}</title>
              <rect x={10} y={110 - (m.planned / top) * 100} width={12} height={(m.planned / top) * 100} rx={2} className="fill-petrol-800" />
              <rect x={26} y={110 - (m.expected / top) * 100} width={12} height={(m.expected / top) * 100} rx={2} className="fill-orange-500" />
              <text x={24} y={125} textAnchor="middle" fontSize={9} className="fill-neutral-700">{m.month}</text>
            </g>
          ))}
        </svg>
      </div>
      <p className="text-sm text-muted sm:col-span-2">{t('payments.forecast.note')}</p>
    </SectionCard>
  );
}
