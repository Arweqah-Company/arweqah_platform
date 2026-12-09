import { BadRequestException, type ArgumentMetadata, type PipeTransform } from '@nestjs/common';

const NUL = '\u0000';
const MAX_DEPTH = 8;

function hasNul(value: unknown, depth = 0): boolean {
  if (typeof value === 'string') return value.includes(NUL);
  if (depth >= MAX_DEPTH || value === null || typeof value !== 'object') return false;
  return Object.values(value as Record<string, unknown>).some((v) => hasNul(v, depth + 1));
}

/** PostgreSQL cannot store the NUL character in text: it is refused at the door (400) instead of failing in the database (500). Runs before the schema pipe on the body, the query and the path. */
export class NoNulCharactersPipe implements PipeTransform {
  transform(value: unknown, metadata: ArgumentMetadata): unknown {
    if (metadata.type !== 'custom' && hasNul(value)) throw new BadRequestException('Text may not contain the NUL character');
    return value;
  }
}
