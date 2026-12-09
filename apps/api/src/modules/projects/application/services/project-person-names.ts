import type { PeopleLookupService } from '../../../../core/access/application/people-lookup.service';

export type PersonName = { nameAr: string; nameEn: string };
export type PersonNameOf = (userId: string | null) => PersonName | null;

/** Looks the people up once and returns a function that names a user id (null when unknown); shared by the targets and the records. */
export async function personNamesOf(people: PeopleLookupService, ids: Array<string | null>): Promise<PersonNameOf> {
  const found = await people.describe([...new Set(ids.filter((v): v is string => !!v))]);
  return (userId) => {
    const p = userId ? found.get(userId) : undefined;
    return p ? { nameAr: p.nameAr, nameEn: p.nameEn } : null;
  };
}
