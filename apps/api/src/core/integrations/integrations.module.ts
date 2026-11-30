import { Global, Module, OnModuleInit } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PermissionCatalog } from '../access/application/permission-catalog';
import { ActiveProviders } from './application/services/active-providers.service';
import { IntegrationProvidersService } from './application/services/integration-providers.service';
import { AiModelsService } from './application/services/ai-models.service';
import { AiProbe } from './application/services/ai-probe';
import { AiService } from './application/services/ai.service';
import { CaptchaProbe } from './application/services/captcha-probe';
import { GeoipProbe } from './application/services/geoip-probe';
import { GithubProbe } from './application/services/github-probe';
import { GithubService } from './application/services/github.service';
import { GithubActionsClient } from './domain/contracts/github-actions.client';
import { GithubHttpClient } from './infrastructure/adapters/github-http.client';
import { GeoipRefreshJob } from './application/services/geoip-refresh.job';
import { GeoipDatabase } from './domain/contracts/geoip-database';
import { MaxmindGeoipDatabase } from './infrastructure/adapters/maxmind-geoip.database';
import { CaptchaService } from './application/services/captcha.service';
import { AiClient } from './domain/contracts/ai-client';
import { CaptchaVerifier } from './domain/contracts/captcha-verifier';
import { AI_STRATEGIES, AiStrategyClient } from './infrastructure/adapters/ai-strategy.client';
import { AnthropicStrategy } from './infrastructure/adapters/anthropic.strategy';
import { CompatibleStrategy } from './infrastructure/adapters/compatible.strategy';
import { TurnstileVerifier } from './infrastructure/adapters/turnstile.verifier';
import { ProbeRegistry } from './application/services/probe-registry';
import { ProviderConfigCodec } from './application/services/provider-config.codec';
import { IntegrationProviderRepository } from './domain/contracts/integration-provider.repository';
import { IntegrationProvider } from './domain/entities/integration-provider.entity';
import { INTEGRATIONS_PERMISSIONS } from './domain/permissions/integrations.permissions';
import { TypeOrmIntegrationProviderRepository } from './infrastructure/repositories/typeorm-integration-provider.repository';
import { AiModelsController } from './presentation/controllers/ai-models.controller';
import { CaptchaController } from './presentation/controllers/captcha.controller';
import { AiProvidersController, CaptchaProvidersController, EmailProvidersController, GeoipProvidersController, GithubProvidersController, TranslationProvidersController } from './presentation/controllers/provider-controllers';

/** Which outside service translates and which one sends e-mail, chosen and tried from the dashboard. Global: translation and e-mail read the active provider. */
@Global()
@Module({
  imports: [TypeOrmModule.forFeature([IntegrationProvider])],
  controllers: [TranslationProvidersController, EmailProvidersController, CaptchaProvidersController, AiProvidersController, GeoipProvidersController, GithubProvidersController, AiModelsController, CaptchaController] as never[],
  providers: [
    IntegrationProvidersService,
    ActiveProviders,
    ProbeRegistry,
    CaptchaService,
    CaptchaProbe,
    GeoipProbe,
    GithubProbe,
    GithubService,
    { provide: GithubActionsClient, useClass: GithubHttpClient },
    GeoipRefreshJob,
    { provide: GeoipDatabase, useClass: MaxmindGeoipDatabase },
    AiService,
    AiModelsService,
    AiProbe,
    AnthropicStrategy,
    CompatibleStrategy,
    { provide: AI_STRATEGIES, useFactory: (...strategies: unknown[]) => strategies, inject: [AnthropicStrategy, CompatibleStrategy] },
    { provide: AiClient, useClass: AiStrategyClient },
    { provide: CaptchaVerifier, useClass: TurnstileVerifier },
    ProviderConfigCodec,
    { provide: IntegrationProviderRepository, useClass: TypeOrmIntegrationProviderRepository },
  ],
  exports: [ActiveProviders, ProbeRegistry, CaptchaService, AiService, GeoipDatabase, GithubService],
})
export class IntegrationsModule implements OnModuleInit {
  constructor(private readonly catalog: PermissionCatalog) {}

  onModuleInit(): void {
    this.catalog.register(INTEGRATIONS_PERMISSIONS);
  }
}
