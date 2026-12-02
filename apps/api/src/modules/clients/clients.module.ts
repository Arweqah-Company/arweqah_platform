import { Module, OnModuleInit } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PermissionCatalog } from '../../core/access/application/permission-catalog';
import { ClientsService } from './application/services/clients.service';
import { ClientProjectsPort } from './domain/contracts/client-projects.port';
import { ClientRepository } from './domain/contracts/client.repository';
import { CLIENT_PERMISSIONS } from './domain/permissions/clients.permissions';
import { NoClientProjectsAdapter } from './infrastructure/adapters/no-client-projects.adapter';
import { TypeOrmClientRepository } from './infrastructure/repositories/typeorm-client.repository';
import { Client } from './domain/entities/client.entity';
import { ClientsController } from './presentation/controllers/clients.controller';

/** The clients (owner parties) of projects: the «Clients» page of the project management menu. */
@Module({
  imports: [TypeOrmModule.forFeature([Client])],
  controllers: [ClientsController],
  providers: [
    ClientsService,
    { provide: ClientRepository, useClass: TypeOrmClientRepository },
    { provide: ClientProjectsPort, useClass: NoClientProjectsAdapter },
  ],
  exports: [ClientsService],
})
export class ClientsModule implements OnModuleInit {
  constructor(private readonly catalog: PermissionCatalog) {}

  onModuleInit(): void {
    this.catalog.register(CLIENT_PERMISSIONS);
  }
}
