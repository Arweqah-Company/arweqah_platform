import { createZodDto, ZodValidationPipe } from 'nestjs-zod';
import { z } from 'zod';
import { detailReportQuerySchema, reportCreateSchema, reportDraftSchema, reportSettingsSchema } from '@arweqah-platform/shared';

export const reportCreatePipe = new ZodValidationPipe(reportCreateSchema);
export const reportDraftPipe = new ZodValidationPipe(reportDraftSchema);
export const reportSettingsPipe = new ZodValidationPipe(reportSettingsSchema);

export class ReportParams extends createZodDto(z.strictObject({ id: z.uuid(), rid: z.uuid() })) {}
export class ReportVersionQueryDto extends createZodDto(z.strictObject({ version: z.enum(['internal', 'owner']).default('internal') })) {}
export class ReportShareBody extends createZodDto(z.strictObject({ shared: z.boolean() })) {}
export class DetailReportQueryDto extends createZodDto(detailReportQuerySchema) {}
