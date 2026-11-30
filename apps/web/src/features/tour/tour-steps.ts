import { CorePermission } from '@arweqah-platform/shared';
import type { TourStepUi } from '@/core/feature';

/** The steps that point at the shell (header, account menu, sidebar); the steps of a page are declared by the feature that owns it. */
export const SHELL_STEPS: TourStepUi[] = [
  { key: 'welcome', target: 'body', placement: 'center' },
  { key: 'account-menu', target: '[data-tour="account-menu"]', placement: 'bottom' },
  { key: 'profile', target: '[data-tour="account:/profile"]', placement: 'start', menu: 'account', can: [{ id: 'update', permission: CorePermission.ProfileUpdate }, { id: 'update_basic', permission: CorePermission.ProfileUpdateBasic }] },
  { key: 'security', target: '[data-tour="account:/security"]', placement: 'start', menu: 'account' },
  { key: 'my-access', target: '[data-tour="account:/my-access"]', placement: 'start', menu: 'account', can: [{ id: 'export', permission: CorePermission.MyAccessExport }] },
  { key: 'docs', target: '[data-tour="account:/docs"]', placement: 'start', menu: 'account' },
  { key: 'sign-out', target: '[data-tour="sign-out"]', placement: 'start', menu: 'account' },
  { key: 'language-theme', target: '[data-tour="language-theme"]', placement: 'bottom' },
  { key: 'notifications', target: '[data-tour="notifications"]', placement: 'bottom', can: [{ id: 'mark', permission: CorePermission.NotificationsMarkRead }, { id: 'export', permission: CorePermission.NotificationsExport }] },
  { key: 'problem-report', target: '[data-tour="problem-report"]', placement: 'top' },
  { key: 'sidebar', target: '[data-tour="sidebar"]', placement: 'end', menu: 'drawer' },
  { key: 'finish', target: 'body', route: '/', placement: 'center' },
  { key: 'admin-mode', target: '[data-tour="admin-mode"]', placement: 'bottom' },
  { key: 'geoip-settings', target: '[data-tour="settings-tab:geoip"]', route: '/service-settings?tab=geoip', placement: 'bottom', can: [{ id: 'edit', permission: CorePermission.IntegrationsGeoipEdit }, { id: 'test', permission: CorePermission.IntegrationsGeoipTest }, { id: 'activate', permission: CorePermission.IntegrationsGeoipActivate }, { id: 'export', permission: CorePermission.IntegrationsGeoipExport }] },
  { key: 'github-settings', target: '[data-tour="settings-tab:github"]', route: '/service-settings?tab=github', placement: 'bottom', can: [{ id: 'edit', permission: CorePermission.IntegrationsGithubEdit }, { id: 'test', permission: CorePermission.IntegrationsGithubTest }, { id: 'activate', permission: CorePermission.IntegrationsGithubActivate }, { id: 'export', permission: CorePermission.IntegrationsGithubExport }] },
  { key: 'captcha-settings', target: '[data-tour="settings-tab:captcha"]', route: '/service-settings?tab=captcha', placement: 'bottom', can: [{ id: 'edit', permission: CorePermission.IntegrationsCaptchaEdit }, { id: 'test', permission: CorePermission.IntegrationsCaptchaTest }, { id: 'activate', permission: CorePermission.IntegrationsCaptchaActivate }, { id: 'export', permission: CorePermission.IntegrationsCaptchaExport }] },
  { key: 'ai-settings', target: '[data-tour="settings-tab:ai"]', route: '/service-settings?tab=ai', placement: 'bottom', can: [{ id: 'edit', permission: CorePermission.IntegrationsAiEdit }, { id: 'test', permission: CorePermission.IntegrationsAiTest }, { id: 'activate', permission: CorePermission.IntegrationsAiActivate }, { id: 'export', permission: CorePermission.IntegrationsAiExport }] },
  { key: 'problem-report-settings', target: '[data-tour="settings-tab:problem-report-settings"]', route: '/service-settings?tab=problem-report-settings', placement: 'bottom', can: [{ id: 'edit', permission: CorePermission.TicketsReportSettingsEdit }] },
  { key: 'problem-fix', target: '[data-tour="problem-fix-settings"]', route: '/service-settings?tab=problem-report-settings', placement: 'auto', can: [{ id: 'edit', permission: CorePermission.TicketsFixSettingsEdit }] },
  { key: 'tour-settings', target: '[data-tour="settings-tab:tour-settings"]', route: '/service-settings?tab=tour-settings', placement: 'bottom', can: [{ id: 'edit', permission: CorePermission.TourSettingsEdit }, { id: 'toggle', permission: CorePermission.TourSettingsToggle }, { id: 'reorder', permission: CorePermission.TourSettingsReorder }, { id: 'reset', permission: CorePermission.TourSettingsReset }, { id: 'export', permission: CorePermission.TourSettingsExport }] },
];
