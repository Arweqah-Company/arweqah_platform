import { useTranslation } from 'react-i18next';
import { Alert } from '@/shared/ui';
import { errorMessage } from '@/shared/lib/error-message';
import { useOwnerLink } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { OwnerBehaviourCard } from './owner-behaviour-card';
import { OwnerInvitationCard } from './owner-invitation-card';
import { OwnerLinkCard } from './owner-link-card';
import { OwnerSharesCard } from './owner-shares-card';

/** Settings → «Owner party»: the link, its behaviour (once it exists), what is shared through it and the invitation e-mail. */
export function OwnerTab({ projectId }: { projectId: string }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(projectId);
  const link = useOwnerLink(projectId, true);
  if (link.error) return <Alert tone="danger">{errorMessage(tc, link.error)}</Alert>;
  if (!link.data) return <div role="status" className="h-24 animate-pulse rounded-3xl bg-neutral-50" aria-label={t('owner.title')} />;
  return (
    <div className="flex flex-col gap-4" data-tour="owner-tab">
      <OwnerLinkCard projectId={projectId} link={link.data} canManage={can(PROJECT_KEYS.clientLink)} />
      {link.data.status !== 'none' && <OwnerBehaviourCard key={`${link.data.expiresOn}-${link.data.allowRequests}-${link.data.notifyEmail}`} projectId={projectId} link={link.data} />}
      <OwnerSharesCard projectId={projectId} canShare={can(PROJECT_KEYS.clientShare)} />
      {link.data.status === 'active' && <OwnerInvitationCard projectId={projectId} canSend={can(PROJECT_KEYS.clientEmail)} />}
    </div>
  );
}
