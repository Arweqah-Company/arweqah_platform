import type { OwnerLinkDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { Button, DateInput, FormField, SectionCard, Switch } from '@/shared/ui';
import { useOwnerLinkCall } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';

/** Settings → owner party, card 2 «link behaviour»: may the client create requests, e-mail it on each update, and the day the link stops working. Each control follows its own key. */
export function OwnerBehaviourCard({ projectId, link }: { projectId: string; link: OwnerLinkDto }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(projectId);
  const call = useOwnerLinkCall(projectId);
  const [form, setForm] = useState({ allowRequests: link.allowRequests, notifyEmail: link.notifyEmail, expiresOn: link.expiresOn ?? '' });
  const changed = form.allowRequests !== link.allowRequests || form.notifyEmail !== link.notifyEmail || form.expiresOn !== link.expiresOn;
  const save = async () => {
    try {
      await call.mutateAsync({ settings: form });
      toast.success(t('owner.behaviour.saved'));
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <SectionCard id="owner-behaviour" title={t('owner.behaviour.title')} action={<Button disabled={!changed || !form.expiresOn || call.isPending} onClick={() => void save()}>{t('owner.behaviour.save')}</Button>}>
      <div className="grid gap-3 sm:col-span-2">
        <Switch label={t('owner.behaviour.allowRequests')} checked={form.allowRequests} disabled={!can(PROJECT_KEYS.clientAllowRequests)} onChange={(allowRequests) => setForm({ ...form, allowRequests })} />
        <Switch label={t('owner.behaviour.notifyEmail')} checked={form.notifyEmail} disabled={!can(PROJECT_KEYS.clientNotify)} onChange={(notifyEmail) => setForm({ ...form, notifyEmail })} />
        <div className="max-w-xs">
          <FormField label={t('owner.behaviour.expiresOn')} hint={t('owner.behaviour.expiresHint')}>{(p) => <DateInput {...p} disabled={!can(PROJECT_KEYS.clientLink)} value={form.expiresOn} onChange={(e) => setForm({ ...form, expiresOn: e.target.value })} />}</FormField>
        </div>
      </div>
    </SectionCard>
  );
}
