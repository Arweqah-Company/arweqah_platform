import type { PlanTone } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { TONE_STYLE } from './plan-tones';

/** The small swatch beside a row's name that carries its colour (the colour's name is its tooltip, never colour alone for the meaning: the key under the chart names it too). */
export function ToneDot({ tone, label }: { tone: PlanTone | null; label?: string }) {
  const { t } = useTranslation('projects');
  if (!tone) return null;
  return <i role="img" aria-label={label ?? t(`plan.tone.${tone}`)} title={label ?? t(`plan.tone.${tone}`)} className={`inline-block size-3 shrink-0 rounded-sm ${TONE_STYLE[tone].swatch}`} />;
}
