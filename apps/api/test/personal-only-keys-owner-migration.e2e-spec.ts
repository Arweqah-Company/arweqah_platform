import { describe, expect, it } from 'vitest';
import { PersonalOnlyKeysToOwner1796900000000 } from '../src/database/migrations/1796900000000-PersonalOnlyKeysToOwner';
import { useTestApp } from './setup/test-app';

describe('Migration PersonalOnlyKeysToOwner: the owner holds every personal-only key directly, whatever the old roles held (FR-250)', () => {
  const t = useTestApp();
  const owner = '00000000-0000-4000-8000-0000000000a1';
  const other = '00000000-0000-4000-8000-0000000000a2';

  it('gives the system-account employee the key when no role ever held it, leaves others alone, and is safe to run twice', async () => {
    const runner = t.db.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
    try {
      await runner.query('CREATE TEMP TABLE employees (user_id uuid, is_system_account boolean)');
      await runner.query('CREATE TEMP TABLE user_permissions (user_id uuid, permission_key varchar, scope varchar, PRIMARY KEY (user_id, permission_key))');
      await runner.query(`INSERT INTO employees VALUES ('${owner}', true), ('${other}', false)`);
      const migration = new PersonalOnlyKeysToOwner1796900000000();
      await migration.up(runner);
      await migration.up(runner);
      const rows = (await runner.query('SELECT user_id, permission_key, scope FROM user_permissions')) as { user_id: string; permission_key: string; scope: string }[];
      expect(rows).toEqual([{ user_id: owner, permission_key: 'tickets.fix_live', scope: 'all' }]);
    } finally {
      await runner.rollbackTransaction();
      await runner.release();
    }
  });
});
