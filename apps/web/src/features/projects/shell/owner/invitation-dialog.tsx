import type { OwnerInvitationPreviewDto } from '@arweqah-platform/shared';
import { OWNER_INVITATION_PASSWORD_VARIABLE } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useLiveError, useRules } from '@/shared/lib/live-validation';
import { Alert, Button, Dialog, DialogFooter, FormField, Input, MultiCombobox, Switch, Textarea } from '@/shared/ui';
import { useOwnerInvitationPreview, useSendOwnerInvitation } from '../../api';

interface Draft {
  to: string[];
  subject: string;
  body: string;
  separatePassword: boolean;
}

function InvitationFields({ preview, draft, onChange }: { preview: OwnerInvitationPreviewDto; draft: Draft; onChange: (d: Draft) => void }) {
  const { t } = useTranslation('projects');
  const rules = useRules();
  const subject = useLiveError(draft.subject, rules.required);
  const options = preview.recipients.map((r) => ({ value: r.id, label: `${r.name} · ${r.email}`, hint: r.hasAccess ? t('owner.invite.hasAccess') : t('owner.invite.noAccess') }));
  const missing = !draft.separatePassword && !draft.body.includes(OWNER_INVITATION_PASSWORD_VARIABLE);
  return (
    <div className="grid gap-4">
      <FormField label={`${t('owner.invite.to')} *`} hint={t('owner.invite.toHint')}>{(p) => <MultiCombobox {...p} label={t('owner.invite.to')} values={draft.to} onChange={(to) => onChange({ ...draft, to })} options={options} />}</FormField>
      <FormField label={`${t('owner.invite.subject')} *`} error={subject.error}>{(p) => <Input {...p} maxLength={200} value={draft.subject} onChange={(e) => onChange({ ...draft, subject: e.target.value })} onBlur={subject.onBlur} />}</FormField>
      <FormField label={`${t('owner.invite.body')} *`} hint={t('owner.invite.bodyHint', { variables: preview.variables.join('  ') })}>{(p) => <Textarea {...p} rows={9} maxLength={5000} value={draft.body} onChange={(e) => onChange({ ...draft, body: e.target.value })} />}</FormField>
      <Switch checked={draft.separatePassword} onChange={(separatePassword) => onChange({ ...draft, separatePassword })} label={t('owner.invite.separate')} />
      {missing && <Alert tone="warning">{t('owner.invite.passwordMissing')}</Alert>}
      <Alert tone="info">{t('owner.invite.newPassword')}</Alert>
    </div>
  );
}

function InvitationForm({ projectId, preview, initial, onClose }: { projectId: string; preview: OwnerInvitationPreviewDto; initial: string[]; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const send = useSendOwnerInvitation(projectId);
  const [draft, setDraft] = useState<Draft>({ to: initial, subject: preview.subject, body: preview.body, separatePassword: false });
  const [looking, setLooking] = useState(false);
  const blocked = draft.to.length === 0 || draft.subject.trim() === '' || (!draft.separatePassword && !draft.body.includes(OWNER_INVITATION_PASSWORD_VARIABLE));
  const submit = async () => {
    try {
      const out = await send.mutateAsync({ ...draft, subject: draft.subject.trim() });
      if (out.status === 'sent') toast.success(t('owner.invite.sentOk', { count: out.recipients.length }));
      else toast.warning(t('owner.invite.sentSome', { failed: out.recipients.filter((r) => !r.sent).length }));
      onClose();
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return (
    <>
      <InvitationFields preview={preview} draft={draft} onChange={setDraft} />
      {looking && <Alert tone="info"><b>{preview.renderedSubject}</b><p className="mt-2 whitespace-pre-line">{preview.renderedBody}</p></Alert>}
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>{tc('actions.cancel')}</Button>
        <Button variant="secondary" onClick={() => setLooking(!looking)}>{t('owner.invite.preview')}</Button>
        <Button disabled={blocked || send.isPending} onClick={() => void submit()}>{t('owner.invite.send')}</Button>
      </DialogFooter>
    </>
  );
}

/** «Send the invitation»: pick the people (each gets a new password), edit the message with its variables, choose to send the password apart, look at the result, send. */
export function InvitationDialog({ projectId, initial = [], onClose }: { projectId: string; initial?: string[]; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const preview = useOwnerInvitationPreview(projectId);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={t('owner.invite.title')} wide>
      {preview.data ? <InvitationForm projectId={projectId} preview={preview.data} initial={initial} onClose={onClose} /> : <p className="text-sm text-muted">{preview.error ? t('owner.invite.loadFailed') : '…'}</p>}
    </Dialog>
  );
}
