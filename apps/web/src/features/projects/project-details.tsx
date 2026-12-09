import { CorePermission, type ProjectDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { Badge, DetailsDialog, DetailsFooter } from '@/shared/ui';
import { HEALTH_TONE, useStageLabel } from './project-list';

/** A project's facts (its interior comes in phase 2): code, client, portfolio, manager, dates and stage. */
export function ProjectDetails({ project, onEdit, onClose }: { project: ProjectDto; onEdit: () => void; onClose: () => void }) {
  const { t, i18n } = useTranslation('projects');
  const stage = useStageLabel();
  const lang = i18n.language;
  const named = (p: { nameAr: string; nameEn: string } | null) => (p ? (lang === 'ar' ? p.nameAr : p.nameEn) || p.nameAr : null);
  return (
    <DetailsDialog
      title={project.name}
      rows={[
        [t('codeShort'), project.zohoCode ? <span dir="ltr">{project.zohoCode}</span> : null],
        [t('client'), project.client?.name ?? null],
        [t('portfolio'), named(project.portfolio)],
        [t('manager'), named(project.manager)],
        [t('start'), project.startDate ? <span dir="ltr">{project.startDate}</span> : null],
        [t('end'), project.endDate ? <span dir="ltr">{project.endDate}</span> : null],
        [t('stage'), stage(project.stage)],
        [t('health'), <Badge tone={HEALTH_TONE[project.health]}>{t(`healthOf.${project.health}`)}</Badge>],
      ]}
      onClose={onClose}
      footer={<DetailsFooter editPermission={CorePermission.ProjectsUpdate} onEdit={onEdit} onClose={onClose} />}
    />
  );
}
