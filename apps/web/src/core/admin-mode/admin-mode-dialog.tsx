import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ApiError } from '../api/api-client';
import { useMe } from '../auth/session';
import { Alert, Button, CodeInput, Dialog } from '@/shared/ui';
import { useAdminMode } from './use-admin-mode';

const FAILURES: Record<string, string> = { CODE_ALREADY_USED: 'adminMode.used', AUTHENTICATOR_LOCKED: 'adminMode.locked' };

/** A person without a linked authenticator app gets the code by e-mail instead (FR-279). */
function EmailCodeStep({ sent, onSent }: { sent: boolean; onSent: () => void }) {
  const { t } = useTranslation();
  const { sendEmailCode } = useAdminMode();
  const email = useMe().data?.email ?? '';
  const send = () => sendEmailCode.mutate(undefined, { onSuccess: onSent, onError: () => toast.error(t('adminMode.emailFailed')) });
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-petrol-50 p-3">
      <p className="text-sm text-fg">{t('adminMode.noAppHint')}</p>
      {sent && <p className="text-sm text-fg" role="status">{t('adminMode.emailSent', { email })}</p>}
      <Button type="button" variant="secondary" size="sm" className="self-start" onClick={send} disabled={sendEmailCode.isPending}>
        {t(sent ? 'adminMode.resendEmail' : 'adminMode.sendEmail')}
      </Button>
    </div>
  );
}

/** Asks for a fresh code from the authenticator app every time admin mode is switched on. */
function CodeForm({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const { activate, emailCodeAvailable } = useAdminMode();
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const submit = async (finalCode: string) => {
    if (activate.isPending) return;
    setError(null);
    try {
      await activate.mutateAsync(sent ? { code: finalCode, method: 'email' } : { code: finalCode });
      toast.success(t('adminMode.turnedOn'));
      onDone();
    } catch (failure) {
      setError(t(FAILURES[failure instanceof ApiError ? failure.code : ''] ?? 'adminMode.invalid'));
      setCode('');
    }
  };
  return (
    <div className="flex flex-col gap-4">
      {emailCodeAvailable && <EmailCodeStep sent={sent} onSent={() => setSent(true)} />}
      {error && <Alert>{error}</Alert>}
      <CodeInput value={code} onChange={setCode} onComplete={(full) => void submit(full)} label={t(sent ? 'adminMode.emailCodeLabel' : 'adminMode.codeLabel')} invalid={!!error} disabled={activate.isPending} autoFocus />
      <p className="text-xs text-muted">{t('adminMode.codeHint')}</p>
    </div>
  );
}

export function AdminModeDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={t('adminMode.dialogTitle')} description={t('adminMode.dialogDescription')}>
      <CodeForm onDone={() => onOpenChange(false)} />
    </Dialog>
  );
}
