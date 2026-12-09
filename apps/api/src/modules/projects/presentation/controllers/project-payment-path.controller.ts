import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import type { PaymentPathDto, PrintDocumentDto } from '@arweqah-platform/shared';
import { CurrentUser } from '../../../../common/presentation/current-user.decorator';
import type { SessionUser } from '../../../../common/presentation/request-context';
import { HiddenWithPage } from '../../../../core/access/presentation/require-permission.decorator';
import { FilesService } from '../../../../core/files/application/files.service';
import { sendOpenedFile, sendPreviewStream } from '../../../../core/files/presentation/send-file';
import { ProjectPaymentPathService } from '../../application/services/project-payment-path.service';
import { CompleteStepBody, PaymentDocumentParams, PaymentParams, PaymentStepParams, ReviseDraftBody, SetStageBody } from '../dtos/project-payment-path.dtos';

/** The billing path of one payment of a project: its stages and steps, doing and taking back a step, moving it to a stage, and its printable draft or invoice.
 * security: self-scoped. No platform key: every method of the service starts with `ProjectAccessService.guard` (the project exists, else 404; the caller's team role in this project holds the key of the step or action, else 403); a payment of another project is a 404; the amounts are left out for a role without `view_amounts`.
 */
@ApiTags('projects')
@Controller('projects/:id/payments/:paymentId')
@HiddenWithPage('projects')
export class ProjectPaymentPathController {
  constructor(private readonly path: ProjectPaymentPathService, private readonly files: FilesService) {}

  @Get('path')
  read(@Param() { id, paymentId }: PaymentParams, @CurrentUser() user: SessionUser): Promise<PaymentPathDto> {
    return this.path.path(id, paymentId, user.id);
  }

  @Post('steps/:step')
  @HttpCode(204)
  async complete(@Param() { id, paymentId, step }: PaymentStepParams, @Body() body: CompleteStepBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.path.complete({ projectId: id, paymentId, stepId: step, actorId: user.id }, body);
  }

  @Delete('steps/:step')
  @HttpCode(204)
  async undo(@Param() { id, paymentId, step }: PaymentStepParams, @CurrentUser() user: SessionUser): Promise<void> {
    await this.path.undo({ projectId: id, paymentId, stepId: step, actorId: user.id });
  }

  @Post('draft-revision')
  @HttpCode(204)
  async revise(@Param() { id, paymentId }: PaymentParams, @Body() body: ReviseDraftBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.path.reviseDraft({ projectId: id, paymentId, actorId: user.id }, body);
  }

  @Put('stage')
  @HttpCode(204)
  async setStage(@Param() { id, paymentId }: PaymentParams, @Body() body: SetStageBody, @CurrentUser() user: SessionUser): Promise<void> {
    await this.path.setStage({ projectId: id, paymentId, actorId: user.id }, body);
  }

  @Get('print/:kind')
  document(@Param() { id, paymentId, kind }: PaymentDocumentParams, @CurrentUser() user: SessionUser): Promise<PrintDocumentDto> {
    return this.path.document({ projectId: id, paymentId, actorId: user.id }, kind);
  }

  @Get('steps/:step/preview')
  async preview(@Param() { id, paymentId, step }: PaymentStepParams, @CurrentUser() user: SessionUser, @Res() res: Response): Promise<void> {
    const file = await this.path.fileOf({ projectId: id, paymentId, stepId: step, actorId: user.id });
    sendPreviewStream(res, file, await this.files.preview(file));
  }

  @Get('steps/:step/content')
  async content(@Param() { id, paymentId, step }: PaymentStepParams, @CurrentUser() user: SessionUser, @Res() res: Response): Promise<void> {
    const file = await this.path.fileOf({ projectId: id, paymentId, stepId: step, actorId: user.id });
    sendOpenedFile(res, file, await this.files.open(file));
  }
}
