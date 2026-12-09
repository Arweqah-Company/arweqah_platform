import { createZodDto } from 'nestjs-zod';
import { createChangeSchema, saveContractSchema, setAddendumSchema, updateChangeSchema } from '@arweqah-platform/shared';
import { z } from 'zod';

export class SaveContractBody extends createZodDto(saveContractSchema) {}
export class CreateChangeBody extends createZodDto(createChangeSchema) {}
export class UpdateChangeBody extends createZodDto(updateChangeSchema) {}
export class SetAddendumBody extends createZodDto(setAddendumSchema) {}
export class ChangeParams extends createZodDto(z.object({ id: z.uuid(), changeId: z.uuid() })) {}
