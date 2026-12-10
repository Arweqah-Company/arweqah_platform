import { addDays, OVERVIEW_UPCOMING_DAYS, type OverviewLateItemDto, type OverviewUpcomingItemDto, type PlanRowDto, type ProjectRequestDto } from '@arweqah-platform/shared';

/** Whole days from `from` to `to` (both `YYYY-MM-DD`). */
export const daysBetween = (from: string, to: string): number => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** The plan rows that count as deliverables (level 1) and as activities (the leaves below them). */
export const isDeliverableRow = (r: PlanRowDto): boolean => r.level === 1;
export const isActivityRow = (r: PlanRowDto): boolean => r.leaf && r.level > 1;

/** A row whose end day passed and whose progress is below 100. */
export const isLateRow = (r: PlanRowDto, today: string): boolean => !!r.end && r.end < today && r.progress < 100;

/** A late item: how many days past its due day it is. */
export const lateItem = (kind: OverviewLateItemDto['kind'], item: { id: string; title: string; due: string }, today: string): OverviewLateItemDto => ({ kind, ...item, daysLate: daysBetween(item.due, today) });

/** True when the day is today or within the next 30 days. */
export const isUpcoming = (day: string | null, today: string): day is string => !!day && day >= today && day <= addDays(today, OVERVIEW_UPCOMING_DAYS);

export const requestOpen = (r: ProjectRequestDto): boolean => !r.cancelled && r.holder !== null;

export const upcomingItem = (kind: OverviewUpcomingItemDto['kind'], item: { id: string; title: string; date: string }): OverviewUpcomingItemDto => ({ kind, ...item });
