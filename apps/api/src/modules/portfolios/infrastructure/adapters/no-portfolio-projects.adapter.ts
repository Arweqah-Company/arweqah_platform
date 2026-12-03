import { Injectable } from '@nestjs/common';
import type { PortfolioProjectRowDto, PortfolioStatsDto } from '@arweqah-platform/shared';
import { PortfolioProjectsPort } from '../../domain/contracts/portfolio-projects.port';

/** The stand-in until the projects module provides the real port: no portfolio has projects yet. */
@Injectable()
export class NoPortfolioProjectsAdapter extends PortfolioProjectsPort {
  statsByPortfolio(): Promise<Map<string, PortfolioStatsDto>> {
    return Promise.resolve(new Map());
  }

  projectsOf(): Promise<PortfolioProjectRowDto[]> {
    return Promise.resolve([]);
  }
}
