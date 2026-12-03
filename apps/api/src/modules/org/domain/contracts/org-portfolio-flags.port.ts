/**
 * The project-management module designates some units as portfolios. The org module only asks which units are, so it never
 * depends on it. Implemented by the portfolios module.
 */
export abstract class OrgPortfolioFlagsPort {
  /** Unit id → portfolio id, for every unit that is a portfolio now. */
  abstract portfolioByUnit(): Promise<Map<string, string>>;
}
