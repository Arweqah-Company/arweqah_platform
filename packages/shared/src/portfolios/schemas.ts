import { z } from 'zod';

/** Designate an organization unit as a portfolio. */
export const designatePortfolioSchema = z.strictObject({ orgNodeId: z.uuid() });
export type DesignatePortfolioInput = z.infer<typeof designatePortfolioSchema>;

export const PORTFOLIO_MANAGER_ROLES = ['manager', 'operations'] as const;
export type PortfolioManagerRole = (typeof PORTFOLIO_MANAGER_ROLES)[number];

/** An extra manager of a portfolio: the person (a user id) and the role they take on this portfolio and its projects. */
export const addPortfolioManagerSchema = z.strictObject({ userId: z.uuid(), role: z.enum(PORTFOLIO_MANAGER_ROLES) });
export type AddPortfolioManagerInput = z.infer<typeof addPortfolioManagerSchema>;

export interface PortfolioManagerDto {
  /** The user id; null for the head of the unit shown from the organization structure. */
  userId: string | null;
  employeeId: string | null;
  name: string;
  role: PortfolioManagerRole;
  /** `org`: the unit's own head (cannot be removed here); `extra`: added on the portfolio (can be removed). */
  source: 'org' | 'extra';
}

/** The numbers of a portfolio. Progress, money and health stay zero until the projects interior exists. */
export interface PortfolioStatsDto {
  projects: number;
  running: number;
  avgProgress: number;
  avgPlanned: number;
  contractValue: number;
  spent: number;
  onTrack: number;
  atRisk: number;
  offTrack: number;
}

export interface PortfolioProjectRowDto {
  id: string;
  name: string;
  manager: string | null;
  stage: number;
  progress: number;
  planned: number;
  health: 'on_track' | 'at_risk' | 'off_track';
  contractValue: number;
  spent: number;
}

export interface PortfolioDto {
  id: string;
  orgNodeId: string;
  nameAr: string;
  nameEn: string;
  pathAr: string;
  pathEn: string;
  managers: PortfolioManagerDto[];
  stats: PortfolioStatsDto;
}

export interface PortfolioDetailsDto extends PortfolioDto {
  projects: PortfolioProjectRowDto[];
}

/** A person that can be added as an extra manager. */
export interface PortfolioPersonDto {
  id: string;
  nameAr: string;
  nameEn: string;
}
