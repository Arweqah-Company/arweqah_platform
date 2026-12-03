import { Injectable } from '@nestjs/common';
import type { PortfolioProjectRowDto, PortfolioStatsDto } from '@arweqah-platform/shared';
import { PeopleLookupService } from '../../../../core/access/application/people-lookup.service';
import { PortfolioProjectsPort } from '../../../portfolios/domain/contracts/portfolio-projects.port';
import { ProjectRepository } from '../../domain/contracts/project.repository';

const LAST_STAGE = 4;

/** The real answer for the portfolios: how many projects each has (money and progress stay zero until the interior exists). */
@Injectable()
export class ProjectPortfolioStatsAdapter extends PortfolioProjectsPort {
  constructor(
    private readonly repo: ProjectRepository,
    private readonly people: PeopleLookupService,
  ) {
    super();
  }

  async statsByPortfolio(portfolioIds: string[]): Promise<Map<string, PortfolioStatsDto>> {
    const stats = new Map<string, PortfolioStatsDto>();
    for (const p of await this.repo.byPortfolios(portfolioIds)) {
      const s = stats.get(p.portfolioId as string) ?? { projects: 0, running: 0, avgProgress: 0, avgPlanned: 0, contractValue: 0, spent: 0, onTrack: 0, atRisk: 0, offTrack: 0 };
      stats.set(p.portfolioId as string, { ...s, projects: s.projects + 1, running: s.running + (p.stage < LAST_STAGE ? 1 : 0), onTrack: s.onTrack + 1 });
    }
    return stats;
  }

  async projectsOf(portfolioId: string): Promise<PortfolioProjectRowDto[]> {
    const rows = await this.repo.byPortfolios([portfolioId]);
    const managers = await this.people.describe(rows.flatMap((r) => (r.managerUserId ? [r.managerUserId] : [])));
    return rows.map((r) => ({ id: r.id, name: r.name, manager: r.managerUserId ? (managers.get(r.managerUserId)?.nameAr ?? null) : null, stage: r.stage, progress: 0, planned: 0, health: 'on_track', contractValue: 0, spent: 0 }));
  }
}
