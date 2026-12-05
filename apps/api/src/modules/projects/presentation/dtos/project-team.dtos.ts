import { createZodDto } from 'nestjs-zod';
import { addMemberSchema, editMemberSchema } from '@arweqah-platform/shared';

export class AddMemberBody extends createZodDto(addMemberSchema) {}
export class EditMemberBody extends createZodDto(editMemberSchema) {}
