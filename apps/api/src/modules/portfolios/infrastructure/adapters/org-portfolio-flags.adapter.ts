import { Injectable } from '@nestjs/common';
import { OrgPortfolioFlagsPort } from '../../../org/domain/contracts/org-portfolio-flags.port';
import { PortfolioRepository } from '../../domain/contracts/portfolio.repository';

/** Tells the organization which units are portfolios, so the structure can show and mark them. */
@Injectable()
export class OrgPortfolioFlagsAdapter extends OrgPortfolioFlagsPort {
  constructor(private readonly portfolios: PortfolioRepository) {
    super();
  }

  async portfolioByUnit(): Promise<Map<string, string>> {
    return new Map((await this.portfolios.list()).map((p) => [p.orgNodeId, p.id]));
  }
}
