import { PLAN_TONES, type PlanToneNames, type PlanTone } from '@arweqah-platform/shared';

export { PLAN_TONES };

/** What each row colour paints: the chart's bar fill and the swatch beside a name (brand tokens, and mixes of them for the extra four). */
export const TONE_STYLE: Record<PlanTone, { fill: string; swatch: string }> = {
  c1: { fill: 'fill-petrol-800', swatch: 'bg-petrol-800' },
  c2: { fill: 'fill-green-400', swatch: 'bg-green-400' },
  c4: { fill: 'fill-beige-300', swatch: 'bg-beige-300' },
  mx1: { fill: 'fill-[color-mix(in_srgb,var(--color-green-400)_50%,var(--color-petrol-800))]', swatch: 'bg-[color-mix(in_srgb,var(--color-green-400)_50%,var(--color-petrol-800))]' },
  mx2: { fill: 'fill-[color-mix(in_srgb,var(--color-orange-500)_45%,var(--color-beige-300))]', swatch: 'bg-[color-mix(in_srgb,var(--color-orange-500)_45%,var(--color-beige-300))]' },
  mx3: { fill: 'fill-[color-mix(in_srgb,var(--color-petrol-800)_55%,var(--color-danger-700))]', swatch: 'bg-[color-mix(in_srgb,var(--color-petrol-800)_55%,var(--color-danger-700))]' },
  mx4: { fill: 'fill-[color-mix(in_srgb,var(--color-yellow-300)_70%,var(--color-orange-500))]', swatch: 'bg-[color-mix(in_srgb,var(--color-yellow-300)_70%,var(--color-orange-500))]' },
  ctl: { fill: 'fill-neutral-500', swatch: 'bg-neutral-500' },
};

/** The name a project gave a colour, or the standard one (`plan.tone.<key>`). */
export const toneLabel = (tone: PlanTone, names: PlanToneNames, standard: (tone: PlanTone) => string): string => names[tone] ?? standard(tone);
