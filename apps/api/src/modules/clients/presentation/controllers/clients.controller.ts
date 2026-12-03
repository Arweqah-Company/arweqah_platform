import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CorePermission, type ClientDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { IdParam } from '../../../../common/presentation/zod-query';
import { HiddenWithPage, RequirePermission } from '../../../../core/access/presentation/require-permission.decorator';
import { ClientsService } from '../../application/services/clients.service';
import { ClientBody } from '../dtos/client.dtos';

@ApiTags('clients')
@Controller('clients')
@HiddenWithPage('clients')
export class ClientsController {
  constructor(private readonly clients: ClientsService) {}

  @Get()
  @RequirePermission(CorePermission.ClientsView)
  list(): Promise<ClientDto[]> {
    return this.clients.list();
  }

  @Post()
  @RequirePermission(CorePermission.ClientsCreate)
  create(@Body() body: ClientBody, @CurrentUser() user: SessionUser): Promise<ClientDto> {
    return this.clients.create(body, user.id);
  }

  @Put(':id')
  @RequirePermission(CorePermission.ClientsUpdate)
  update(@Param() { id }: IdParam, @Body() body: ClientBody, @CurrentUser() user: SessionUser): Promise<ClientDto> {
    return this.clients.update(id, body, user.id);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission(CorePermission.ClientsDelete)
  async remove(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<void> {
    await this.clients.remove(id, user.id);
  }
}
