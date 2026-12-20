import { Injectable } from '@nestjs/common';
import { PermissionTargetRepository, type TargetRef } from '../domain/permission-target.repository';

/** People (users) to choose from and to name, for the modules that pick a person (the extra managers of a portfolio, a project's manager…). */
@Injectable()
export class PeopleLookupService {
  constructor(private readonly targets: PermissionTargetRepository) {}

  /** People matching the search (from the first letter); `limit` (default 30) is raised by the import templates that list everyone. */
  search(search?: string, limit?: number): Promise<TargetRef[]> {
    return this.targets.list('user', search, limit);
  }

  async describe(ids: string[]): Promise<Map<string, TargetRef>> {
    const found = await Promise.all([...new Set(ids)].map((id) => this.targets.find('user', id)));
    return new Map(found.flatMap((p) => (p ? [[p.id, p] as const] : [])));
  }
}
