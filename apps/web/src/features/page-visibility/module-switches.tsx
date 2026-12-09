import type { ModuleVisibilityDto } from '@arweqah-platform/shared';
import { CorePermission } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Can, usePermissions } from '@/core/permissions/can';
import { errorMessage } from '@/shared/lib/error-message';
import { saveWithToast } from '@/shared/lib/use-save-toast';
import { Alert, ConfirmDialog, SectionCard, Switch } from '@/shared/ui';
import { useSetModule } from './api';

/** One module card: name, its pages, the on / off switch (switching off asks first). */
function ModuleCard({ module, onToggle }: { module: ModuleVisibilityDto; onToggle: (next: boolean) => void }) {
  const { t } = useTranslation('pageVisibility');
  const { can } = usePermissions();
  const name = t(`module.${module.key}`);
  return (
    <li className={`flex flex-col gap-3 rounded-2xl border p-4 ${module.enabled ? 'border-neutral-200 bg-white' : 'border-danger-700 bg-danger-50'}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col">
          <span className="font-bold">{name}</span>
          <span className="text-sm text-muted">{t('modulesCount', { count: module.pages.length })}</span>
        </div>
        <Switch checked={module.enabled} disabled={!can(CorePermission.PagesManageModules)} label={t('moduleSwitchLabel', { name })} onChange={onToggle} />
      </div>
      <ul className="flex flex-wrap gap-1.5">
        {module.pages.map((page) => <li key={page} className={`rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-0.5 text-xs text-muted ${module.enabled ? '' : 'line-through'}`}>{t(`page.${page}`)}</li>)}
      </ul>
      <span className={`text-sm font-medium ${module.enabled ? 'text-success' : 'text-danger-text'}`}>{module.enabled ? t('moduleRunning') : t('moduleStopped')}</span>
    </li>
  );
}

/** The modules a platform administrator may switch off for everyone (FR-282). */
export function ModuleSwitches({ modules }: { modules: ModuleVisibilityDto[] }) {
  const { t } = useTranslation('pageVisibility');
  const { t: tc } = useTranslation();
  const save = useSetModule();
  const [asking, setAsking] = useState<ModuleVisibilityDto | null>(null);
  const stopped = modules.filter((m) => !m.enabled);
  const submit = saveWithToast(save.mutateAsync, t('moduleSaved'));
  const change = (module: ModuleVisibilityDto, enabled: boolean) => (enabled ? void submit({ key: module.key, enabled }) : setAsking(module));
  return (
    <SectionCard id="modules" title={t('modulesTitle')} description={t('modulesIntro')}>
      <div className="flex flex-col gap-4 sm:col-span-2">
        {stopped.length > 0 && <Alert tone="danger">{t('stoppedAlert', { names: stopped.map((m) => t(`module.${m.key}`)).join(t('separator')) })}</Alert>}
        {save.isError && <Alert>{errorMessage(tc, save.error)}</Alert>}
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((m) => <ModuleCard key={m.key} module={m} onToggle={(next) => change(m, next)} />)}
        </ul>
        <p className="text-sm text-muted">{t('adminNote')}</p>
      </div>
      <Can permission={CorePermission.PagesManageModules}>
        <ConfirmDialog open={!!asking} onOpenChange={(open) => { if (!open) setAsking(null); }} tone="danger" busy={save.isPending} confirmLabel={t('confirmStop')}
          title={t('confirmTitle', { name: asking ? t(`module.${asking.key}`) : '' })} description={t('confirmBody', { count: asking?.pages.length ?? 0 })}
          onConfirm={async () => { if (asking) await submit({ key: asking.key, enabled: false }); setAsking(null); }} />
      </Can>
    </SectionCard>
  );
}
