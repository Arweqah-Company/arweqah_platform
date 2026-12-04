import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Select } from '@/shared/ui';

interface Props {
  count: number;
  team: { userId: string; nameAr: string; nameEn: string }[];
  can: { assign: boolean; progress: boolean; shift: boolean; milestone: boolean };
  onAssign: (userId: string | null) => void;
  onProgress: (value: number) => void;
  onShift: (days: number) => void;
  onMilestone: () => void;
  onClear: () => void;
}

const STEPS = [0, 25, 50, 75, 100] as const;

/** The bar that appears once rows are ticked: «N rows selected», assign a person, set progress (0 / 25 / 50 / 75 / 100), move the dates by a number of days (later or earlier), mark or unmark a milestone, clear the selection. It acts on the detailed rows among those ticked. */
export function BulkBar({ count, team, can, onAssign, onProgress, onShift, onMilestone, onClear }: Props) {
  const { t, i18n } = useTranslation('projects');
  const [days, setDays] = useState(1);
  const name = (m: { nameAr: string; nameEn: string }) => (i18n.language === 'ar' ? m.nameAr : m.nameEn) || m.nameAr;
  const box = 'h-9 rounded-lg border border-neutral-200 bg-white px-2 text-sm';
  return (
    <div role="region" aria-label={t('plan.bulk.title')} className="flex flex-wrap items-center gap-3 rounded-2xl border border-neutral-200 bg-petrol-50 px-4 py-2.5">
      <b className="text-sm">{t('plan.bulk.selected', { n: count })}</b>
      {can.assign && (
        <span className="w-44"><Select aria-label={t('plan.bulk.assign')} value="" onChange={(e) => e.target.value && onAssign(e.target.value === '-' ? null : e.target.value)}><option value="">{t('plan.bulk.assign')}</option><option value="-">{t('plan.bulk.noAssignee')}</option>{team.map((m) => <option key={m.userId} value={m.userId}>{name(m)}</option>)}</Select></span>
      )}
      {can.progress && (
        <span className="flex items-center gap-1" role="group" aria-label={t('plan.bulk.progress')}>
          <span className="text-xs text-muted">{t('plan.bulk.progress')}</span>
          {STEPS.map((n) => <Button key={n} size="sm" variant="secondary" onClick={() => onProgress(n)}>{n}%</Button>)}
        </span>
      )}
      {can.shift && (
        <span className="flex items-center gap-1" role="group" aria-label={t('plan.bulk.shiftDays')}>
          <input type="number" min={1} dir="ltr" aria-label={t('plan.bulk.shiftDays')} className={`${box} w-16`} value={days} onChange={(e) => setDays(Math.max(1, Math.round(Number(e.target.value) || 1)))} />
          <Button size="sm" variant="secondary" onClick={() => onShift(days)}>{t('plan.bulk.delay')}</Button>
          <Button size="sm" variant="secondary" onClick={() => onShift(-days)}>{t('plan.bulk.advance')}</Button>
        </span>
      )}
      {can.milestone && <Button size="sm" variant="secondary" onClick={onMilestone}>{t('plan.bulk.milestone')}</Button>}
      <Button size="sm" variant="ghost" onClick={onClear}>{t('plan.bulk.clear')}</Button>
    </div>
  );
}
