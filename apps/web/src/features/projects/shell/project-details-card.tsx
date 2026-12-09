import { CorePermission, type ProjectDto } from '@arweqah-platform/shared';
import { PenLine } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Can } from '@/core/permissions/can';
import { formatDate } from '@/shared/lib/format-date';
import { Button } from '@/shared/ui';
import { ProjectDialog } from '../project-dialog';

const named = (lang: string, p: { nameAr: string; nameEn: string } | null) => (p ? (lang === 'ar' ? p.nameAr : p.nameEn) || p.nameAr : '—');

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs text-muted">{label}</div>
      <div className="font-medium">{children}</div>
    </div>
  );
}

/** «Project details» card of the settings: the form's data and the button that opens the project's own form. */
export function ProjectDetailsCard({ project }: { project: ProjectDto }) {
  const { t, i18n } = useTranslation('projects');
  const [editing, setEditing] = useState(false);
  return (
    <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm shadow-ink/5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{t('settings.detailsTitle')}</h2>
        <Can permission={CorePermission.ProjectsUpdate}>
          <Button variant="secondary" size="sm" onClick={() => setEditing(true)}><PenLine className="size-4" aria-hidden />{t('settings.edit')}</Button>
        </Can>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] gap-x-6 gap-y-5">
        <Fact label={t('name')}>{project.name}</Fact>
        <Fact label={t('code')}><span dir="ltr">{project.zohoCode ?? '—'}</span></Fact>
        <Fact label={t('manager')}>{named(i18n.language, project.manager)}</Fact>
        <Fact label={t('portfolio')}>{named(i18n.language, project.portfolio)}</Fact>
        <Fact label={t('client')}>{project.client?.name ?? '—'}</Fact>
        <Fact label={t('settings.fromTo')}><span dir="ltr">{project.startDate ? formatDate(project.startDate) : '—'} ← {project.endDate ? formatDate(project.endDate) : '—'}</span></Fact>
      </div>
      {editing && <ProjectDialog project={project} onClose={() => setEditing(false)} />}
    </section>
  );
}
