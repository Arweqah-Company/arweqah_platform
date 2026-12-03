import { Module, OnModuleInit } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PermissionCatalog } from '../../core/access/application/permission-catalog';
import { ProjectDocumentsDefaultsService } from './application/services/project-documents-defaults.service';
import { ProjectDocumentsService } from './application/services/project-documents.service';
import { ProjectDocumentUsagePort } from './domain/contracts/project-document-usage.port';
import { ProjectDocumentRepository } from './domain/contracts/project-document.repository';
import { ProjectDocumentType } from './domain/entities/project-document-type.entity';
import { PROJECT_DOCUMENT_PERMISSIONS } from './domain/permissions/project-documents.permissions';
import { NoProjectDocumentUsageAdapter } from './infrastructure/adapters/no-project-document-usage.adapter';
import { TypeOrmProjectDocumentRepository } from './infrastructure/repositories/typeorm-project-document.repository';
import { ProjectDocumentsController } from './presentation/controllers/project-documents.controller';

/** The catalog of document types uploaded inside every project: the «Document types» page of the project management menu. */
@Module({
  imports: [TypeOrmModule.forFeature([ProjectDocumentType])],
  controllers: [ProjectDocumentsController],
  providers: [
    ProjectDocumentsService,
    ProjectDocumentsDefaultsService,
    { provide: ProjectDocumentRepository, useClass: TypeOrmProjectDocumentRepository },
    { provide: ProjectDocumentUsagePort, useClass: NoProjectDocumentUsageAdapter },
  ],
  exports: [ProjectDocumentsService, ProjectDocumentsDefaultsService],
})
export class ProjectDocumentsModule implements OnModuleInit {
  constructor(private readonly catalog: PermissionCatalog) {}

  onModuleInit(): void {
    this.catalog.register(PROJECT_DOCUMENT_PERMISSIONS);
  }
}
