/** Audit action names of the portfolios module. Services use these constants, never inline strings. */
export const PORTFOLIO_AUDIT = {
  designated: 'portfolio.designated',
  undesignated: 'portfolio.undesignated',
  managerAdded: 'portfolio.manager_added',
  managerRemoved: 'portfolio.manager_removed',
} as const;
