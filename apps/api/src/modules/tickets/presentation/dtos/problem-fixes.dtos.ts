import { createZodDto } from 'nestjs-zod';
import { problemFixProgressSchema, problemFixResultSchema, problemFixSettingsSchema } from '@arweqah-platform/shared';

export class ProblemFixSettingsBody extends createZodDto(problemFixSettingsSchema) {}
export class ProblemFixProgressBody extends createZodDto(problemFixProgressSchema) {}
export class ProblemFixResultBody extends createZodDto(problemFixResultSchema) {}
