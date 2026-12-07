import type { TargetPersonDto, TargetWorkStatus } from '@arweqah-platform/shared';
import { formatNumber } from '@/shared/lib/format-number';

/** A person's name in the language of the screen. */
export const personName = (p: TargetPersonDto | null, lang: string): string => (p ? (lang === 'ar' ? p.nameAr : p.nameEn) || p.nameAr : '');

/** «X of Y unit» with Latin digits. */
export const achievedText = (achieved: number, target: number): string => `${formatNumber(achieved)} / ${formatNumber(target)}`;

export const STATUS_TONE: Record<TargetWorkStatus, 'neutral' | 'info' | 'danger' | 'success'> = { not_started: 'neutral', in_progress: 'info', stalled: 'danger', done: 'success' };

export const NO_OWNER = '';

/** The kind of a work is free text; these are the suggestions (a work already used in the project is offered too). */
export const WORK_KIND_HINTS = ['workshop', 'training', 'publication', 'review', 'campaign'] as const;

/** The unit of a target is free text; these are the examples offered first (units already used in the project follow). */
export const UNIT_HINTS = ['output', 'trainee', 'workshop', 'publication', 'percent'] as const;
