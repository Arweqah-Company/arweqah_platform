import { CorePermission } from '@arweqah-platform/shared';
import { describe, expect, it } from 'vitest';
import { Role } from './role.entity';

describe('Role.replacePermissions (FR-250)', () => {
  it('never carries a personal-only key, even when a seeder or a rule asks for every key', () => {
    const role = new Role();
    role.replacePermissions([
      { key: CorePermission.TicketsView, scope: 'all' },
      { key: CorePermission.TicketsFixLive, scope: 'all' },
    ]);
    expect(role.permissions.map((p) => p.key)).toEqual([CorePermission.TicketsView]);
  });
});
