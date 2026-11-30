import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { createZodDto } from 'nestjs-zod';
import { auditQuerySchema, CorePermission, deleteAuditEntriesSchema, type AuditLogDto, type DeleteAuditEntriesResultDto, type Paginated } from '@arweqah-platform/shared';
import { IdParam } from '../../../common/presentation/zod-query';
import type { AccessContext } from '../../access/domain/access-context';
import { Access, HiddenWithPage, RequireAdminMode, RequirePermission } from '../../access/presentation/require-permission.decorator';
import { AuditPurgeService } from '../application/audit-purge.service';
import { AuditService } from '../application/audit.service';
import type { ChainCheck } from '../domain/audit-chain';

class AuditQueryDto extends createZodDto(auditQuerySchema) {}
class DeleteAuditEntriesBody extends createZodDto(deleteAuditEntriesSchema) {}

@ApiTags('audit')
@Controller('audit-logs')
@RequireAdminMode()
@HiddenWithPage('audit')
export class AuditController {
  constructor(
    private readonly audit: AuditService,
    private readonly purge: AuditPurgeService,
  ) {}

  /** Is the log untouched? The entries must chain: each one hashes to what it says and points at the one before. */
  @Get('verify')
  @RequirePermission(CorePermission.AuditVerify)
  verify(): Promise<ChainCheck> {
    return this.audit.verify();
  }

  @Get()
  @RequirePermission(CorePermission.AuditView)
  search(@Query() query: AuditQueryDto): Promise<Paginated<AuditLogDto>> {
    return this.audit.search(query);
  }

  /** Deletes one entry for good (FR-246): 404 when it is not there, 422 for the record of a deletion or of a broken chain. */
  @Delete(':id')
  @HttpCode(204)
  @RequirePermission(CorePermission.AuditDelete)
  async remove(@Access() ctx: AccessContext, @Param() { id }: IdParam): Promise<void> {
    await this.purge.deleteOne(id, ctx.userId);
  }

  /** Deletes the ticked entries for good, up to 500 at a time; the protected ones are kept and counted. */
  @Post('delete')
  @HttpCode(200)
  @RequirePermission(CorePermission.AuditDelete)
  removeMany(@Access() ctx: AccessContext, @Body() body: DeleteAuditEntriesBody): Promise<DeleteAuditEntriesResultDto> {
    return this.purge.deleteMany(body.ids, ctx.userId);
  }
}
