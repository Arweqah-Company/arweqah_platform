import { CorePermission } from '@arweqah-platform/shared';
import { integrationsController } from './integrations.controller';

export const TranslationProvidersController = integrationsController('translation', 'translation-settings', {
  view: CorePermission.IntegrationsTranslationView,
  edit: CorePermission.IntegrationsTranslationEdit,
  test: CorePermission.IntegrationsTranslationTest,
  activate: CorePermission.IntegrationsTranslationActivate,
});

export const EmailProvidersController = integrationsController('email', 'email-settings', {
  view: CorePermission.IntegrationsEmailView,
  edit: CorePermission.IntegrationsEmailEdit,
  test: CorePermission.IntegrationsEmailTest,
  activate: CorePermission.IntegrationsEmailActivate,
});

export const CaptchaProvidersController = integrationsController('captcha', 'captcha-settings', {
  view: CorePermission.IntegrationsCaptchaView,
  edit: CorePermission.IntegrationsCaptchaEdit,
  test: CorePermission.IntegrationsCaptchaTest,
  activate: CorePermission.IntegrationsCaptchaActivate,
});

export const GeoipProvidersController = integrationsController('geoip', 'geoip-settings', {
  view: CorePermission.IntegrationsGeoipView,
  edit: CorePermission.IntegrationsGeoipEdit,
  test: CorePermission.IntegrationsGeoipTest,
  activate: CorePermission.IntegrationsGeoipActivate,
});

export const GithubProvidersController = integrationsController('github', 'github-settings', {
  view: CorePermission.IntegrationsGithubView,
  edit: CorePermission.IntegrationsGithubEdit,
  test: CorePermission.IntegrationsGithubTest,
  activate: CorePermission.IntegrationsGithubActivate,
});

export const AiProvidersController = integrationsController('ai', 'ai-settings', {
  view: CorePermission.IntegrationsAiView,
  edit: CorePermission.IntegrationsAiEdit,
  test: CorePermission.IntegrationsAiTest,
  activate: CorePermission.IntegrationsAiActivate,
});
