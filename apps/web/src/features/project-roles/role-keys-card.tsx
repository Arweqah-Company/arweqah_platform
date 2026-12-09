import { ALL_PROJECT_KEYS, CorePermission, PROJECT_KEY_SECTIONS, type ProjectRoleDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Link } from 'react-router';
import { Can, usePermissions } from '@/core/permissions/can';
import { errorMessage } from '@/shared/lib/error-message';
import { Alert, Button, SearchInput } from '@/shared/ui';
import { useSetRoleKeys } from './api';
import { RoleKeysMatrix } from './role-keys-matrix';

/** The team keys of the selected role: «select all» / «clear all», a search, the platform note and the keys by section. A person with `project_roles.set_keys` ticks them; each tick is saved at once. */
export function RoleKeysCard({ role }: { role: ProjectRoleDto | undefined }) {
  const { t } = useTranslation('project-roles');
  const { t: tc } = useTranslation();
  const { can } = usePermissions();
  const save = useSetRoleKeys();
  const [term, setTerm] = useState('');
  const held = new Set(role?.keys ?? []);
  const editable = !!role && can(CorePermission.ProjectRolesSetKeys);
  const set = (keys: string[]) => role && save.mutate({ id: role.id, keys }, { onError: (error) => toast.error(errorMessage(tc, error)) });
  const toggle = (key: string, on: boolean) => set(on ? [...held, key] : [...held].filter((k) => k !== key));
  return (
    <section aria-labelledby="role-keys-title" className="flex flex-col gap-4 rounded-[var(--radius-panel)] border border-neutral-200 bg-white p-6 shadow-sm shadow-ink/5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="role-keys-title" className="text-lg font-bold">{role ? t('keysOf', { name: role.name }) : t('keysTitle')}</h2>
        {editable && (
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => set(ALL_PROJECT_KEYS)}>{t('selectAll')}</Button>
            <Button variant="secondary" size="sm" onClick={() => set([])}>{t('clearAll')}</Button>
          </div>
        )}
      </div>
      <SearchInput className="sm:max-w-none" aria-label={t('keySearchLabel')} placeholder={t('keySearchPlaceholder')} value={term} onChange={(e) => setTerm(e.target.value)} />
      <Alert tone="info">
        <p>{t('scopeNote')}</p>
        <Can permission={CorePermission.PermissionsView}><Link to="/permissions" className="mt-2 inline-block font-medium text-link underline">{t('openPermissions')}</Link></Can>
      </Alert>
      {role && <RoleKeysMatrix sections={PROJECT_KEY_SECTIONS} held={held} term={term} disabled={!editable} onToggle={toggle} />}
    </section>
  );
}
