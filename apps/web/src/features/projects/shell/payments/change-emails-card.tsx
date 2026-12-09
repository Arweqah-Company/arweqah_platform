import type { ChangeEmailDto } from '@arweqah-platform/shared';
import { Mail, RotateCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { formatDateTime } from '@/shared/lib/format-date';
import { Badge, Button } from '@/shared/ui';
import { useChangeEmailCall, useChangeEmails } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';

function EmailLine({ projectId, email, canSend }: { projectId: string; email: ChangeEmailDto; canSend: boolean }) {
  const { t, i18n } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const call = useChangeEmailCall(projectId, email.changeId);
  const by = email.sentBy ? (i18n.language === 'ar' ? email.sentBy.nameAr : email.sentBy.nameEn) || email.sentBy.nameAr : null;
  const retry = async () => {
    try {
      const out = await call.mutateAsync({ retry: email.id });
      if (out.status === 'sent') toast.success(t('payments.email.sentOk'));
      else toast.warning(t('payments.email.sentFailed', { error: out.error ?? '' }));
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <li className="grid gap-1 rounded-xl border border-neutral-200 p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={email.status === 'sent' ? 'success' : 'danger'}>{t(`payments.email.statusOf.${email.status}`)}</Badge>
        <span dir="ltr" className="text-muted">{formatDateTime(email.sentAt)}</span>
        {by && <span className="text-muted">{by}</span>}
        {email.status === 'failed' && canSend && <Button size="sm" variant="secondary" disabled={call.isPending} onClick={() => void retry()}><RotateCw className="size-4" aria-hidden />{t('payments.email.retry')}</Button>}
      </div>
      <b>{email.subject}</b>
      <span dir="ltr" className="text-muted">{email.to.join(', ')}</span>
      {email.error && <span className="text-danger-text">{email.error}</span>}
    </li>
  );
}

/** «Documentation and sending to the client» of one change request: the e-mails sent with their status and the button to send (and to send a failed one again). */
export function ChangeEmailsCard({ projectId, changeId, canWrite, onSend }: { projectId: string; changeId: string; canWrite: boolean; onSend: () => void }) {
  const { t } = useTranslation('projects');
  const { can } = useProjectKeys(projectId);
  const seeLog = can(PROJECT_KEYS.chgEmailLog);
  const emails = useChangeEmails(projectId, changeId, seeLog);
  return (
    <section aria-label={t('payments.email.card')} className="grid gap-3">
      {canWrite && <div><Button size="sm" onClick={onSend}><Mail className="size-4" aria-hidden />{t('payments.email.open')}</Button></div>}
      {seeLog && (emails.data?.length ? <ul className="grid gap-2">{emails.data.map((e) => <EmailLine key={e.id} projectId={projectId} email={e} canSend={canWrite} />)}</ul> : <p className="text-sm text-muted">{emails.isPending ? '…' : t('payments.email.none')}</p>)}
    </section>
  );
}
