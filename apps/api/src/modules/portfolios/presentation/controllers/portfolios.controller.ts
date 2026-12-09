import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CorePermission, type PortfolioDetailsDto, type PortfolioDto, type PortfolioPersonDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { IdParam } from '../../../../common/presentation/zod-query';
import type { AccessContext } from '../../../../core/access/domain/access-context';
import { Access, HiddenWithPage, RequirePermission } from '../../../../core/access/presentation/require-permission.decorator';
import { PortfoliosService } from '../../application/services/portfolios.service';
import { AddPortfolioManagerBody, DesignatePortfolioBody, ManagerParam, PortfolioPeopleQuery } from '../dtos/portfolio.dtos';

@ApiTags('portfolios')
@Controller('portfolios')
@HiddenWithPage('portfolios')
export class PortfoliosController {
  constructor(private readonly portfolios: PortfoliosService) {}

  @Get()
  @RequirePermission(CorePermission.PortfoliosView)
  list(@Access() ctx: AccessContext): Promise<PortfolioDto[]> {
    return this.portfolios.list(ctx);
  }

  @Get('unit-choices')
  @RequirePermission(CorePermission.PortfoliosDesignate)
  unitChoices() {
    return this.portfolios.unitChoices();
  }

  @Get('people')
  @RequirePermission(CorePermission.PortfoliosManagerAdd)
  people(@Query() { q }: PortfolioPeopleQuery): Promise<PortfolioPersonDto[]> {
    return this.portfolios.searchPeople(q);
  }

  @Get(':id')
  @RequirePermission(CorePermission.PortfoliosDetails)
  details(@Access() ctx: AccessContext, @Param() { id }: IdParam): Promise<PortfolioDetailsDto> {
    return this.portfolios.details(ctx, id);
  }

  @Post()
  @RequirePermission(CorePermission.PortfoliosDesignate)
  designate(@Access() ctx: AccessContext, @Body() body: DesignatePortfolioBody, @CurrentUser() user: SessionUser): Promise<PortfolioDto> {
    return this.portfolios.designate(ctx, body.orgNodeId, user.id);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission(CorePermission.PortfoliosUndesignate)
  async undesignate(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<void> {
    await this.portfolios.undesignate(id, user.id);
  }

  @Post(':id/managers')
  @RequirePermission(CorePermission.PortfoliosManagerAdd)
  addManager(@Access() ctx: AccessContext, @Param() { id }: IdParam, @Body() body: AddPortfolioManagerBody, @CurrentUser() user: SessionUser): Promise<PortfolioDto> {
    return this.portfolios.addManager(ctx, id, body, user.id);
  }

  @Delete(':id/managers/:userId')
  @RequirePermission(CorePermission.PortfoliosManagerRemove)
  removeManager(@Access() ctx: AccessContext, @Param() { id, userId }: ManagerParam, @CurrentUser() user: SessionUser): Promise<PortfolioDto> {
    return this.portfolios.removeManager(ctx, id, userId, user.id);
  }
}
