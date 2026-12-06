import { useTranslation } from 'react-i18next';
import { Alert } from '@/shared/ui';
import { previewDoor } from './api';
import { PortalHome } from './portal-home';

/** What the owner party sees of a project, drawn inside the team's own screen: the same components and the same reads, with the sharing the manager set; an action only shows its window and says nothing was saved. */
export function PortalPreview({ projectId }: { projectId: string }) {
  const { t } = useTranslation('owner-portal');
  return (
    <div className="flex flex-col gap-4">
      <Alert tone="info">{t('preview.note')}</Alert>
      <PortalHome token={previewDoor(projectId)} />
    </div>
  );
}
