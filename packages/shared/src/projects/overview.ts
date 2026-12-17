import { z } from 'zod';
import type { ReportStatus } from './reports';

/** The kinds of late item the «Currently late» card gathers (a filter of the card). */
export const OVERVIEW_LATE_KINDS = ['request', 'payment', 'deliverable', 'activity', 'cost', 'decision'] as const;
export type OverviewLateKind = (typeof OVERVIEW_LATE_KINDS)[number];

/** The kinds of date the «Next 30 days» card gathers (decision 95). */
export const OVERVIEW_UPCOMING_KINDS = ['payment', 'deliverable', 'request', 'decision'] as const;
export type OverviewUpcomingKind = (typeof OVERVIEW_UPCOMING_KINDS)[number];

/** The days ahead the «Next» card looks. */
export const OVERVIEW_UPCOMING_DAYS = 30;

/** The five main documents of the «Main documents» card, in the order the owner wrote them. */
export const OVERVIEW_DOCUMENT_CODES = ['1.1', '0.1', '0.2', '2.1', '3.1'] as const;

export interface OverviewLateItemDto {
  kind: OverviewLateKind;
  id: string;
  title: string;
  /** The day it was due (`2026-12-01`). */
  due: string;
  daysLate: number;
}

export interface OverviewUpcomingItemDto {
  kind: OverviewUpcomingKind;
  id: string;
  title: string;
  date: string;
}

export interface OverviewLastReportDto {
  id: string;
  number: number;
  declaredStatus: ReportStatus;
  periodFrom: string;
  periodTo: string;
}

export interface OverviewDocumentDto {
  code: string;
  name: string;
  files: number;
}

/** The summary tab. A card whose key the caller's team role lacks (or whose source it may not read) is left out of the object. */
export interface OverviewSummaryDto {
  late?: OverviewLateItemDto[];
  upcoming?: OverviewUpcomingItemDto[];
  /** Null while no report is issued. */
  lastReport?: OverviewLastReportDto | null;
  documents?: OverviewDocumentDto[];
}

export interface OverviewFinanceDto {
  contractNo: string | null;
  /** The amounts are null for a person without the amounts key. */
  contractValue: number | null;
  approvedChanges: number | null;
  currentValue: number | null;
  budget: number | null;
  spent: number | null;
  party: string | null;
  ourRole: 'solo' | 'lead_partner' | 'partner' | null;
  signedOn: string | null;
  vatPercent: number | null;
  paymentsCount: number | null;
}

export interface OverviewDeliverableDto {
  id: string;
  wbs: string;
  name: string;
  progress: number;
  start: string | null;
  end: string | null;
}

/** The «About the project and its details» tab. Each part is left out when the caller's role may not read its source. */
export interface OverviewDetailsDto {
  /** The project's duration in months (the contract tab's rule); null without both dates. */
  months: number | null;
  /** Null while no text is written. */
  about?: string | null;
  finance?: OverviewFinanceDto;
  deliverables?: OverviewDeliverableDto[];
  team?: { userId: string; nameAr: string; nameEn: string; roleName: string }[];
  stakeholders?: { id: string; name: string; email: string }[];
}

export const MAX_PROJECT_ABOUT = 4000;
/** The «Summary and goals» text of a project (empty clears it). */
export const projectAboutSchema = z.strictObject({ about: z.string().trim().max(MAX_PROJECT_ABOUT) });
export type ProjectAboutInput = z.infer<typeof projectAboutSchema>;
