import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, FormField, Select } from '@/shared/ui';
import { previewDoor, usePortalPreviewPeople } from './api';
import { PortalHome } from './portal-home';

/** What the owner party sees of a project, drawn inside the team's own screen: the same components and the same reads, with the sharing the manager set, as a person of the owner party chosen from the list (their name and «new» marks); an action only shows its window and says nothing was saved. */
export function PortalPreview({ projectId }: { projectId: string }) {
  const { t } = useTranslation('owner-portal');
  const people = usePortalPreviewPeople(projectId);
  const [as, setAs] = useState('');
  return (
    <div className="flex flex-col gap-4">
      <Alert tone="info">{t('preview.note')}</Alert>
      {(people.data?.length ?? 0) > 0 && (
        <div className="max-w-sm">
          <FormField label={t('preview.as')} hint={t('preview.asHint')}>{(p) => <Select {...p} value={as} onChange={(e) => setAs(e.target.value)}><option value="">{t('preview.asNone')}</option>{people.data?.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select>}</FormField>
        </div>
      )}
      <PortalHome token={previewDoor(projectId, as || undefined)} />
    </div>
  );
}
