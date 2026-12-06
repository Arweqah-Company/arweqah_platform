import { createZodDto } from 'nestjs-zod';
import { targetInputSchema, targetListQuerySchema, targetMeasurementSchema, targetQuantitySchema, targetUpdateSchema, targetWorkInputSchema } from '@arweqah-platform/shared';
import { z } from 'zod';

export class TargetListQueryDto extends createZodDto(targetListQuerySchema) {}
export class TargetBody extends createZodDto(targetInputSchema) {}
export class TargetUpdateBody extends createZodDto(targetUpdateSchema) {}
export class TargetWorkBody extends createZodDto(targetWorkInputSchema) {}
export class TargetQuantityBody extends createZodDto(targetQuantitySchema) {}
export class TargetMeasurementBody extends createZodDto(targetMeasurementSchema) {}
export class TargetParams extends createZodDto(z.object({ id: z.uuid(), tid: z.uuid() })) {}
export class TargetWorkParams extends createZodDto(z.object({ id: z.uuid(), wid: z.uuid() })) {}
export class TargetMeasurementParams extends createZodDto(z.object({ id: z.uuid(), mid: z.uuid() })) {}
