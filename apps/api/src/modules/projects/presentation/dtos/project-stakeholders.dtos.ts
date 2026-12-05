import { createZodDto } from 'nestjs-zod';
import { stakeholderSchema, stakeholdersQuerySchema } from '@arweqah-platform/shared';
import { z } from 'zod';

export class StakeholderBody extends createZodDto(stakeholderSchema) {}
export class StakeholdersQueryDto extends createZodDto(stakeholdersQuerySchema) {}
export class StakeholderParams extends createZodDto(z.object({ id: z.uuid(), stakeholderId: z.uuid() })) {}
