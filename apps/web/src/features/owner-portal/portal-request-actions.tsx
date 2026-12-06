import type { PortalRequestDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Button } from '@/shared/ui';
import { PortalError, usePortalAct, usePortalMe } from './api';
import { ReasonDialog } from './portal-reason-dialog';

/** The buttons under a request the owner party holds: answer the step, and (for an approval) ask for changes with a reason. A request held by the team shows none but a note saying so (an approval reaches them once the team sends it). */
export function RequestActions({ token, request, onDone }: { token: string; request: PortalRequestDto; onDone: () => void }) {
  const { t } = useTranslation('owner-portal');
  const act = usePortalAct(token);
  const me = usePortalMe(token);
  const [rejecting, setRejecting] = useState(false);
  if (request.holder === 'team') return <Alert tone="info">{t(request.type === 'approval' ? 'act.withTeamApproval' : 'act.withTeam')}</Alert>;
  if (request.holder !== 'owner') return null;
  const run = (path: string, body?: unknown) => act.mutate({ path: `requests/${request.id}/${path}`, body }, { onSuccess: onDone });
  const name = me.data?.person.name ?? '';
  return (
    <>
      <StepButtons request={request} busy={act.isPending} name={name} onStep={() => run('step')} onAskChanges={() => setRejecting(true)} />
      {act.error instanceof PortalError && !rejecting && <Alert tone="danger">{act.error.status === 422 ? t('act.changed') : t('unavailable')}</Alert>}
      {rejecting && <ReasonDialog title={t('act.askChanges')} label={t('act.reasonChanges')} confirm={t('act.sendChanges')} name={name} busy={act.isPending} error={act.error} onSubmit={(reason) => run('reject', { reason })} onClose={() => setRejecting(false)} />}
    </>
  );
}

function StepButtons({ request, busy, name, onStep, onAskChanges }: { request: PortalRequestDto; busy: boolean; name: string; onStep: () => void; onAskChanges: () => void }) {
  const { t } = useTranslation('owner-portal');
  return (
    <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
      <p className="me-auto text-xs text-muted">{t('act.recorded', { name })}</p>
      {request.type === 'approval' && <Button variant="secondary" disabled={busy} onClick={onAskChanges}>{t('act.askChanges')}</Button>}
      <Button disabled={busy} onClick={onStep}>{request.type === 'approval' ? t('act.approve') : t('act.done')}</Button>
    </div>
  );
}
