import { HIDEABLE_PROJECT_SECTIONS, type ProjectDto } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { useSaveProjectSettings } from '../../api';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';
import { PROJECT_TABS } from '../project-tabs';

/** «Visible sections of this project»: a check box per hideable section (records and targets are listed but not built yet). Whoever holds the sections key decides; a hidden section leaves the tab bar. */
export function SectionsCard({ project }: { project: ProjectDto }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { can } = useProjectKeys(project.id);
  const save = useSaveProjectSettings(project.id);
  const hidden = new Set(project.hiddenSections);
  const toggle = async (id: string, visible: boolean) => {
    const next = new Set(hidden);
    if (visible) next.delete(id);
    else next.add(id);
    try {
      await save.mutateAsync({ planLastLevel: project.planLastLevel, hiddenSections: [...next] as never });
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  const label = (id: string) => t(PROJECT_TABS.find((x) => x.id === id)?.labelKey ?? `shell.tab.${id}`);
  return (
    <section className="flex flex-col gap-3 rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm shadow-ink/5">
      <h2 className="text-lg font-bold">{t('details.sectionsTitle')}</h2>
      <p className="text-sm text-muted">{t('details.sectionsNote')}</p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {HIDEABLE_PROJECT_SECTIONS.map((id) => (
          <li key={id}>
            <label className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-neutral-200 px-3">
              <span>{label(id)}</span>
              <input type="checkbox" className="size-5 accent-petrol-800" checked={!hidden.has(id)} disabled={!can(PROJECT_KEYS.sections) || save.isPending} onChange={(e) => toggle(id, e.target.checked)} />
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}
