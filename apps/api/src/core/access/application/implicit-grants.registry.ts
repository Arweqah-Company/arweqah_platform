import { Injectable } from '@nestjs/common';
import type { PermissionGrant } from '@arweqah-platform/shared';

/** A module that gives a person grants that come from something other than a role (being on a project's team, for example). */
export interface ImplicitGrantsProvider {
  grantsFor(userId: string): Promise<PermissionGrant[]>;
}

/** The modules that give grants outside the roles register here; the access context of a person is their role grants and every provider's grants. A module calls `ACCESS_CHANGED` for the person when what its provider reads changes. */
@Injectable()
export class ImplicitGrantsRegistry {
  private readonly providers: ImplicitGrantsProvider[] = [];

  register(provider: ImplicitGrantsProvider): void {
    this.providers.push(provider);
  }

  async grantsFor(userId: string): Promise<PermissionGrant[]> {
    return (await Promise.all(this.providers.map((p) => p.grantsFor(userId)))).flat();
  }
}
