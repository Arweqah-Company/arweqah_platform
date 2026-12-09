import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CorePermission, type ProjectDocumentDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { IdParam } from '../../../../common/presentation/zod-query';
import { HiddenWithPage, RequirePermission } from '../../../../core/access/presentation/require-permission.decorator';
import { ProjectDocumentsService } from '../../application/services/project-documents.service';
import { CreateProjectDocumentBody, UpdateProjectDocumentBody } from '../dtos/project-document.dtos';

@ApiTags('project-documents')
@Controller('project-documents')
@HiddenWithPage('project-documents')
export class ProjectDocumentsController {
  constructor(private readonly documents: ProjectDocumentsService) {}

  @Get()
  @RequirePermission(CorePermission.ProjectDocumentsView)
  list(): Promise<ProjectDocumentDto[]> {
    return this.documents.list();
  }

  @Post()
  @RequirePermission(CorePermission.ProjectDocumentsCreate)
  create(@Body() body: CreateProjectDocumentBody, @CurrentUser() user: SessionUser): Promise<ProjectDocumentDto> {
    return this.documents.create(body, user.id);
  }

  @Put(':id')
  @RequirePermission(CorePermission.ProjectDocumentsUpdate)
  update(@Param() { id }: IdParam, @Body() body: UpdateProjectDocumentBody, @CurrentUser() user: SessionUser): Promise<ProjectDocumentDto> {
    return this.documents.update(id, body, user.id);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermission(CorePermission.ProjectDocumentsDelete)
  async remove(@Param() { id }: IdParam, @CurrentUser() user: SessionUser): Promise<void> {
    await this.documents.remove(id, user.id);
  }
}
