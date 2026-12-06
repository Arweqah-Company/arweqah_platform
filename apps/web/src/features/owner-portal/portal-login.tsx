import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button, FormField, Input } from '@/shared/ui';
import { PortalError, usePortalLogin } from './api';

/** The sign-in of the owner party: nothing about the project shows before it, and every failure reads the same, except the lock after five wrong tries. */
export function PortalLogin({ token }: { token: string }) {
  const { t } = useTranslation('owner-portal');
  const login = usePortalLogin(token);
  const [form, setForm] = useState({ email: '', password: '' });
  const failure = login.error instanceof PortalError ? login.error : null;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (form.email && form.password && !login.isPending) login.mutate({ email: form.email.trim(), password: form.password });
  };
  return (
    <section aria-labelledby="portal-login-title" className="mx-auto w-full max-w-md rounded-3xl border border-neutral-200 bg-white p-8 shadow-sm shadow-ink/5">
      <h1 id="portal-login-title" className="text-2xl font-bold">{t('login.title')}</h1>
      <p className="mt-1 text-sm text-muted">{t('login.hint')}</p>
      <form className="mt-6 grid gap-4" onSubmit={submit} noValidate>
        <FormField label={t('login.email')}>{(p) => <Input {...p} type="email" dir="ltr" autoComplete="username" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />}</FormField>
        <FormField label={t('login.password')}>{(p) => <Input {...p} type="password" dir="ltr" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />}</FormField>
        {failure && <Alert tone="danger">{failure.status === 429 ? t('login.locked') : t('login.wrong')}</Alert>}
        <Button type="submit" disabled={!form.email || !form.password || login.isPending}>{t('login.submit')}</Button>
      </form>
      <p className="mt-4 text-xs text-muted">{t('login.note')}</p>
    </section>
  );
}
