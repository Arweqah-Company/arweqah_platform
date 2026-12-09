import { Module, OnModuleInit } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PermissionCatalog } from '../../core/access/application/permission-catalog';
import { ProjectDocumentsModule } from '../project-documents/project-documents.module';
import { StageListsDefaultsService } from './application/services/stage-lists-defaults.service';
import { StageListsService } from './application/services/stage-lists.service';
import { StageListDocumentsPort } from './domain/contracts/stage-list-documents.port';
import { StageListRepository } from './domain/contracts/stage-list.repository';
import { StageTemplate } from './domain/entities/stage-template.entity';
import { STAGE_LIST_PERMISSIONS } from './domain/permissions/stage-lists.permissions';
import { ProjectDocumentsNamesAdapter } from './infrastructure/adapters/project-documents-names.adapter';
import { TypeOrmStageListRepository } from './infrastructure/repositories/typeorm-stage-list.repository';
import { StageListsController } from './presentation/controllers/stage-lists.controller';

/** The lists that track what is done and what is left under each stage of a project: the «Stage lists» page of the project management menu. */
@Module({
  imports: [TypeOrmModule.forFeature([StageTemplate]), ProjectDocumentsModule],
  controllers: [StageListsController],
  providers: [
    StageListsService,
    StageListsDefaultsService,
    { provide: StageListRepository, useClass: TypeOrmStageListRepository },
    { provide: StageListDocumentsPort, useClass: ProjectDocumentsNamesAdapter },
  ],
  exports: [StageListsService, StageListsDefaultsService],
})
export class StageListsModule implements OnModuleInit {
  constructor(private readonly catalog: PermissionCatalog) {}

  onModuleInit(): void {
    this.catalog.register(STAGE_LIST_PERMISSIONS);
  }
}
