import type { FeatureModule } from '@/core/feature';
import ar from './i18n/ar.json';
import en from './i18n/en.json';

export { PortalPreview } from './portal-preview';

/** The owner party's portal (FR-272): a page of its own outside the employees' shell, entered with the secret link, an e-mail and a password. */
export const ownerPortalFeature: FeatureModule = {
  id: 'owner-portal',
  publicRoutes: [{ path: '/portal/:token', lazy: () => import('./portal-page').then((m) => ({ Component: m.PortalPage })) }],
  i18n: { ar, en },
};
