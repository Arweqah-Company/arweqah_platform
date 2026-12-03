import type { PortfolioManagerRole } from '@arweqah-platform/shared';

export interface PortfolioView {
  id: string;
  orgNodeId: string;
}

export interface ExtraManagerView {
  portfolioId: string;
  userId: string;
  role: PortfolioManagerRole;
}
