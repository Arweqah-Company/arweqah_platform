import type { PortfolioProjectRowDto, PortfolioStatsDto } from '@arweqah-platform/shared';

/** What the portfolios need from the projects: the numbers of each portfolio and its projects. The projects module implements it. */
export abstract class PortfolioProjectsPort {
  abstract statsByPortfolio(portfolioIds: string[]): Promise<Map<string, PortfolioStatsDto>>;
  abstract projectsOf(portfolioId: string): Promise<PortfolioProjectRowDto[]>;
}
