import { CorePermission } from '@arweqah-platform/shared';
import { Briefcase } from 'lucide-react';
import { PAGE_MAIN_TARGET, type FeatureModule } from '@/core/feature';
import ar from './i18n/ar.json';
import en from './i18n/en.json';

export { useDesignatePortfolio, useUndesignatePortfolio } from './api';

export const portfoliosFeature: FeatureModule = {
  id: 'portfolios',
  routes: [
    { path: '/projects/portfolios', lazy: () => import('./portfolios-page').then((m) => ({ Component: m.PortfoliosPage })) },
    { path: '/projects/portfolios/:id', lazy: () => import('./portfolio-page').then((m) => ({ Component: m.PortfolioPage })) },
  ],
  nav: [{ to: '/projects/portfolios', labelKey: 'nav.portfolios', icon: Briefcase, group: 'projects', rank: 2, permission: CorePermission.PortfoliosView, pageKey: 'portfolios' }],
  tour: [
    { key: 'portfolios', target: PAGE_MAIN_TARGET, route: '/projects/portfolios', placement: 'auto', can: [{ id: 'designate', permission: CorePermission.PortfoliosDesignate }, { id: 'details', permission: CorePermission.PortfoliosDetails }, { id: 'managers', permission: CorePermission.PortfoliosManagerAdd }, { id: 'export', permission: CorePermission.PortfoliosExport }] },
  ],
  i18n: { ar, en },
};
