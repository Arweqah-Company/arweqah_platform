import type { ProjectDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { Badge, SegmentedControl } from '@/shared/ui';
import { useSaveProjectSettings } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';

/** «Last level of the plan»: detailed activity (four levels) or general activity (three); the badge says which. The plan itself is built in a later release, so nothing deeper can exist yet. */
export function PlanLevelCard({ project }: { project: ProjectDto }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(project.id);
  const save = useSaveProjectSettings(project.id);
  const change = async (level: '3' | '2') => {
    try {
      await save.mutateAsync({ planLastLevel: level === '3' ? 3 : 2, hiddenSections: project.hiddenSections as never });
      toast.success(t(level === '3' ? 'details.levelDetailed' : 'details.levelGeneral'));
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  const level = String(project.planLastLevel) as '3' | '2';
  return (
    <section className="flex flex-col gap-3 rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm shadow-ink/5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{t('details.levelTitle')}</h2>
        <Badge tone="info">{t(level === '3' ? 'details.fourLevels' : 'details.threeLevels')}</Badge>
      </div>
      <p className="text-sm text-muted">{t('details.levelNote')}</p>
      {can(PROJECT_KEYS.planLastLevel) ? (
        <SegmentedControl variant="outlined" label={t('details.levelTitle')} value={level} onChange={change} choices={[{ id: '3', label: t('details.optionDetailed') }, { id: '2', label: t('details.optionGeneral') }]} />
      ) : (
        <p className="text-sm">{t(level === '3' ? 'details.levelDetailed' : 'details.levelGeneral')}</p>
      )}
    </section>
  );
}
