import { LogOut } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';
import { Alert, Button } from '@/shared/ui';
import { PortalError, usePortalLogout, usePortalMe } from './api';
import { PortalHome } from './portal-home';
import { PortalLogin } from './portal-login';
import { PortalShell } from './portal-shell';

/** `/portal/:token`: the sign-in until the person is in, then their project's header, the summary and the tabs of what is shared. */
export function PortalPage() {
  const { t } = useTranslation('owner-portal');
  const { token = '' } = useParams();
  const me = usePortalMe(token);
  const logout = usePortalLogout(token);
  if (me.isPending) return <PortalShell><div role="status" aria-label={t('loading')} className="h-32 animate-pulse rounded-3xl bg-white" /></PortalShell>;
  if (me.error && !(me.error instanceof PortalError && me.error.status === 401)) return <PortalShell><Alert tone="danger">{t('unavailable')}</Alert></PortalShell>;
  if (!me.data) return <PortalShell><PortalLogin token={token} /></PortalShell>;
  return (
    <PortalShell aside={<Button variant="secondary" disabled={logout.isPending} onClick={() => logout.mutate()}><LogOut className="size-4 rtl:-scale-x-100" aria-hidden />{t('logout')}</Button>}>
      <section className="rounded-3xl bg-ink p-6 text-cream" aria-label={me.data.project.name}>
        <p className="text-sm opacity-85">{t('welcome', { name: me.data.person.name })}</p>
        <h1 className="mt-1 font-heading text-2xl font-bold">{me.data.project.name}</h1>
        {me.data.project.client && <p className="text-sm opacity-85">{me.data.project.client}</p>}
      </section>
      <PortalHome token={token} />
    </PortalShell>
  );
}
