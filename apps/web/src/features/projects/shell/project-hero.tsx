import type { ProjectDto } from '@arweqah-platform/shared';
import { Link2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/shared/lib/format-date';
import { formatNumber } from '@/shared/lib/format-number';
import { ProgressBar } from '@/shared/ui';
import { useStageLabel } from '../project-list';

/** The dark header of a project (the artifact's hero): name, owner, code, dates, stage and the owner-link button on one side, the health and progress on the other. */
export function ProjectHero({ project }: { project: ProjectDto }) {
  const { t } = useTranslation('projects');
  const stage = useStageLabel();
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
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" disabled title={t('shell.linkSoon')} className="inline-flex min-h-9 items-center gap-2 rounded-[var(--radius-button)] bg-cream px-3 text-sm font-medium text-ink opacity-55">
            <Link2 className="size-4" aria-hidden />
            {t('shell.linkCreate')}
          </button>
        </div>
      </div>
      <div>
        <div className="flex items-center justify-between gap-2">
          <b className="text-2xl">{t(`healthOf.${project.health}`)}</b>
          <span dir="ltr" className="text-[1.6rem] font-bold">{formatNumber(project.progress)}%</span>
        </div>
        <ProgressBar value={project.progress} label={t('progress')} className="mt-1 h-2 w-full bg-cream/20 ring-0 [&_rect]:fill-green-400" />
        <p className="mt-1 text-sm opacity-85">{t('shell.progressLine', { progress: formatNumber(project.progress), planned: formatNumber(project.planned) })}</p>
      </div>
    </section>
  );
}
