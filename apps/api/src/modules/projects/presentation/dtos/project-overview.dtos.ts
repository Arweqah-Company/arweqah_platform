import { createZodDto } from 'nestjs-zod';
import { projectAboutSchema } from '@arweqah-platform/shared';

export class ProjectAboutBody extends createZodDto(projectAboutSchema) {}
