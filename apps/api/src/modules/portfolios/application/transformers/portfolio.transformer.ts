import type { OrgTreeLeaderDto, PortfolioDetailsDto, PortfolioDto, PortfolioManagerDto, PortfolioProjectRowDto, PortfolioStatsDto } from '@arweqah-platform/shared';
import type { ExtraManagerView, PortfolioView } from '../../domain/types/portfolio.types';

export const EMPTY_STATS: PortfolioStatsDto = { projects: 0, running: 0, avgProgress: 0, avgPlanned: 0, contractValue: 0, spent: 0, onTrack: 0, atRisk: 0, offTrack: 0 };

export interface UnitNames {
  nameAr: string;
  nameEn: string;
  pathAr: string;
  pathEn: string;
}

/** The managers of a portfolio: the unit's own heads first (from the organization), then the people added on the portfolio. */
export function toManagers(heads: OrgTreeLeaderDto[], extras: ExtraManagerView[], names: Map<string, { nameAr: string }>): PortfolioManagerDto[] {
  const own = heads.map((h): PortfolioManagerDto => ({ userId: null, employeeId: h.employeeId, name: h.name, role: 'manager', source: 'org' }));
  const added = extras.map((e): PortfolioManagerDto => ({ userId: e.userId, employeeId: null, name: names.get(e.userId)?.nameAr ?? '', role: e.role, source: 'extra' }));
  return [...own, ...added];
}

export function toPortfolioDto(p: PortfolioView, unit: UnitNames | undefined, managers: PortfolioManagerDto[], stats: PortfolioStatsDto | undefined): PortfolioDto {
  return { id: p.id, orgNodeId: p.orgNodeId, nameAr: unit?.nameAr ?? '', nameEn: unit?.nameEn ?? '', pathAr: unit?.pathAr ?? '', pathEn: unit?.pathEn ?? '', managers, stats: stats ?? EMPTY_STATS };
}

export const toDetailsDto = (dto: PortfolioDto, projects: PortfolioProjectRowDto[]): PortfolioDetailsDto => ({ ...dto, projects });
