import { CorePermission, type ProjectRoleDto } from '@arweqah-platform/shared';
import { KeyRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Can } from '@/core/permissions/can';
import { Alert, EmptyState } from '@/shared/ui';

/** The keys of the selected role. In phase 1 there are none: they are generated from the sections of a project (phase 2), so the card explains where the platform permissions live and says when the keys will appear. */
export function RoleKeysCard({ role }: { role: ProjectRoleDto | undefined }) {
  const { t } = useTranslation('project-roles');
  return (
    <section aria-labelledby="role-keys-title" className="flex flex-col gap-4 rounded-[var(--radius-panel)] border border-neutral-200 bg-white p-6 shadow-sm shadow-ink/5">
      <h2 id="role-keys-title" className="text-lg font-bold">{role ? t('keysOf', { name: role.name }) : t('keysTitle')}</h2>
      <Alert tone="info">
        <p>{t('scopeNote')}</p>
        <Can permission={CorePermission.PermissionsView}><Link to="/permissions" className="mt-2 inline-block font-medium text-link underline">{t('openPermissions')}</Link></Can>
      </Alert>
      <EmptyState icon={KeyRound} title={t('keysEmptyTitle')} description={t('keysEmptyBody')} />
    </section>
  );
}
