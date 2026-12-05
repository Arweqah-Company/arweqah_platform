import { projectRequestFlow, type ProjectRequestDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shared/ui';
import { isOverdue, PRIORITY_TONE } from './request-model';

export function PriorityBadge({ priority }: { priority: ProjectRequestDto['priority'] }) {
  const { t } = useTranslation('projects');
  return <Badge tone={PRIORITY_TONE[priority]}>{t(`requests.priority.${priority}`)}</Badge>;
}

export function DirectionBadge({ origin }: { origin: ProjectRequestDto['origin'] }) {
  const { t } = useTranslation('projects');
  return <Badge tone={origin === 'owner' ? 'warning' : 'info'}>{t(`requests.direction.${origin}`)}</Badge>;
}

export function TypeBadge({ type }: { type: ProjectRequestDto['type'] }) {
  const { t } = useTranslation('projects');
  return <Badge tone={type === 'approval' ? 'info' : 'neutral'}>{t(`requests.type.${type}`)}</Badge>;
}

/** Where the request stands: «done», «cancelled», or the step name and who holds it. */
export function StateBadge({ request }: { request: ProjectRequestDto }) {
  const { t } = useTranslation('projects');
  if (request.cancelled) return <Badge tone="neutral">{t('requests.cancelled')}</Badge>;
  if (!request.holder) return <Badge tone="success">{t('requests.step.done')}</Badge>;
  const step = projectRequestFlow(request.origin, request.type)[request.step];
  return <Badge tone={isOverdue(request) ? 'danger' : 'warning'}>{t(`requests.step.${step?.key}`)} · {t(`requests.holder.${request.holder}`)}</Badge>;
}
