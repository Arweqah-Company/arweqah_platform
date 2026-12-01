import { Injectable } from '@nestjs/common';
import {
  baseScopeOf,
  PERSONAL_ONLY_PERMISSION_KEYS,
  type PermissionTargetKind,
  type PermissionCatalogGroup,
  type PermissionDefinition,
  type PermissionGrant,
} from '@arweqah-platform/shared';
import { PersonalOnlyPermissionError, ScopeNotAllowedError, UnknownPermissionError } from '../domain/errors';

/**
 * Registry of every permission the running modules declare (Registry pattern).
 * Each module registers its definitions on init; roles may only reference these.
 */
@Injectable()
export class PermissionCatalog {
  private readonly definitions = new Map<string, PermissionDefinition>();

  register(definitions: PermissionDefinition[]): void {
    for (const def of definitions) {
      if (this.definitions.has(def.key)) throw new Error(`Duplicate permission ${def.key}`);
      this.definitions.set(def.key, def);
    }
  }

  all(): PermissionDefinition[] {
    return [...this.definitions.values()];
  }

  grouped(): PermissionCatalogGroup[] {
    const groups = new Map<string, PermissionDefinition[]>();
    for (const def of this.definitions.values()) {
      groups.set(def.module, [...(groups.get(def.module) ?? []), def]);
    }
    return [...groups].map(([module, permissions]) => ({ module, permissions }));
  }

  assertValid(grants: PermissionGrant[]): void {
    for (const grant of grants) {
      const def = this.definitions.get(grant.key);
      if (!def) throw new UnknownPermissionError(grant.key);
      if (!def.scopes.includes(baseScopeOf(grant.scope))) throw new ScopeNotAllowedError(grant.key, grant.scope);
    }
  }

  /** Personal-only keys (see `PERSONAL_ONLY_PERMISSION_KEYS`) go to one person; a role, a group of roles or a group of people may not carry them. `target` is what the grants are placed on. */
  assertTarget(grants: PermissionGrant[], target: PermissionTargetKind | 'role'): void {
    if (target === 'user') return;
    const bad = grants.find((g) => (PERSONAL_ONLY_PERMISSION_KEYS as readonly string[]).includes(g.key));
    if (bad) throw new PersonalOnlyPermissionError(bad.key);
  }
}
