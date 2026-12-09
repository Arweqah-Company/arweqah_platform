import { createZodDto, ZodValidationPipe } from 'nestjs-zod';
import { z } from 'zod';
import { detailReportQuerySchema, reportCreateSchema, reportDefinitionSchema, reportDraftSchema, reportSettingsSchema, savedReportInputSchema, reportPrintSchema } from '@arweqah-platform/shared';

export const reportCreatePipe = new ZodValidationPipe(reportCreateSchema);
export const reportDraftPipe = new ZodValidationPipe(reportDraftSchema);
export const reportSettingsPipe = new ZodValidationPipe(reportSettingsSchema);

export class ReportFileParams extends createZodDto(z.strictObject({ id: z.uuid(), rid: z.uuid(), fileId: z.uuid() })) {}
export class ReportParams extends createZodDto(z.strictObject({ id: z.uuid(), rid: z.uuid() })) {}
export class ReportVersionQueryDto extends createZodDto(z.strictObject({ version: z.enum(['internal', 'owner']).default('internal') })) {}
export class ReportPdfQueryDto extends createZodDto(z.strictObject({ version: z.enum(['internal', 'owner']).default('internal'), lang: z.enum(['ar', 'en']).default('ar') })) {}
export class ReportShareBody extends createZodDto(z.strictObject({ shared: z.boolean() })) {}
export class DetailReportQueryDto extends createZodDto(detailReportQuerySchema) {}

export const customReportRunPipe = new ZodValidationPipe(reportDefinitionSchema);
export const savedReportPipe = new ZodValidationPipe(savedReportInputSchema);
export class SavedReportParams extends createZodDto(z.strictObject({ id: z.uuid(), sid: z.uuid() })) {}
export const reportPrintPipe = new ZodValidationPipe(reportPrintSchema);
