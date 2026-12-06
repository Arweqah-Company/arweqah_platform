import { workCalendar, type ProjectDto } from '@arweqah-platform/shared';
import { Eye, Link2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { formatDate } from '@/shared/lib/format-date';
import { formatNumber } from '@/shared/lib/format-number';
import { ProgressBar } from '@/shared/ui';
import { useOwnerLink, usePlan } from '../api';
import { useStageLabel } from '../project-list';
import { useProjectKeys } from './project-access';
import { PROJECT_KEYS } from './project-keys';
import { planPace } from './plan/plan-view';

const BUTTON = 'inline-flex min-h-9 items-center gap-2 rounded-[var(--radius-button)] bg-cream px-3 text-sm font-medium text-ink';

/** The owner-link buttons of the header: «create» before the link exists, «owner link» after (both open the owner tab of the settings), and «what the owner party sees» (the preview). Each has its own key. */
function OwnerButtons({ projectId }: { projectId: string }) {
  const { t } = useTranslation('projects');
  const navigate = useNavigate();
  const { can } = useProjectKeys(projectId);
  const link = can(PROJECT_KEYS.tabClient);
  const preview = can(PROJECT_KEYS.clientPreview);
  const status = useOwnerLink(projectId, link).data?.status;
  if (!link && !preview) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {link && (
        <button type="button" data-tour="owner-link-button" onClick={() => navigate(`/projects/${projectId}/settings?tab=owner`)} className={BUTTON}>
          <Link2 className="size-4" aria-hidden />
          {status && status !== 'none' ? t('shell.linkOpen') : t('shell.linkCreate')}
        </button>
      )}
      {preview && (
        <button type="button" data-tour="owner-preview-button" onClick={() => navigate(`/projects/${projectId}/owner-preview`)} className={BUTTON}>
          <Eye className="size-4" aria-hidden />
          {t('shell.ownerPreview')}
        </button>
      )}
    </div>
  );
}

/** The dark header of a project (the artifact's hero): name, owner, code, dates, stage and the owner-link button on one side, the health and progress on the other. */
export function ProjectHero({ project }: { project: ProjectDto }) {
  const { t } = useTranslation('projects');
  const stage = useStageLabel();
  const { can } = useProjectKeys(project.id);
  const plan = usePlan(project.id, can(PROJECT_KEYS.planView)).data;
  const pace = plan && plan.rows.some((r) => r.leaf && r.start) ? planPace(plan.rows, plan.today, workCalendar(plan.calendar)) : null;
  const { progress, planned, health } = pace ?? { progress: project.progress, planned: project.planned, health: project.health };
  const pill = 'rounded-full bg-cream/12 px-3 py-0.5 text-sm';
  return (
    <section aria-label={project.name} data-tour="project-hero" className="grid gap-4 rounded-3xl bg-ink p-5 text-cream sm:p-6 md:grid-cols-2">
      <div className="min-w-0">
        <h1 className="font-heading text-2xl font-bold">{project.name}</h1>
        <p className="text-sm opacity-85">{project.client?.name ?? ''}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {project.zohoCode && <span dir="ltr" className={pill}>{project.zohoCode}</span>}
          <span className={pill}><span dir="ltr">{project.startDate ? formatDate(project.startDate) : '—'} ← {project.endDate ? formatDate(project.endDate) : '—'}</span></span>
          <span className={pill}>{stage(project.stage)}</span>
        </div>
        <OwnerButtons projectId={project.id} />
      </div>
      <div>
        <div className="flex items-center justify-between gap-2">
          <b className="text-2xl">{t(`healthOf.${health}`)}</b>
          <span dir="ltr" className="text-[1.6rem] font-bold">{formatNumber(Math.round(progress))}%</span>
        </div>
        <ProgressBar value={Math.round(progress)} label={t('progress')} className="mt-1 h-2 w-full bg-cream/20 ring-0 [&_rect]:fill-green-400" />
        <p className="mt-1 text-sm opacity-85">{t('shell.progressLine', { progress: formatNumber(Math.round(progress)), planned: formatNumber(Math.round(planned)) })}</p>
      </div>
    </section>
  );
}
