import { ArrowRight } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { Alert, Button, PageHeader } from '@/shared/ui';
import { useProjectKeys } from '../project-access';
import { PROJECT_KEYS } from '../project-keys';

// The portal's screens come through the feature's own entry, and only when this page is opened.
const PortalPreview = lazy(() => import('../../../owner-portal').then((m) => ({ default: m.PortalPreview })));

/** «What the owner party sees»: the portal drawn inside the team's screen, with the sharing the manager set. Needs the preview key of this project. */
export function OwnerPreviewPage() {
  const { t } = useTranslation('projects');
  const { id = '' } = useParams();
  const { can, ready } = useProjectKeys(id);
  return (
    <>
      <PageHeader title={t('owner.preview.title')} description={t('owner.preview.hint')} actions={<Button asChild variant="secondary"><Link to={`/projects/${id}`}><ArrowRight className="size-4 rtl:rotate-0 ltr:rotate-180" aria-hidden />{t('owner.preview.back')}</Link></Button>} />
      {ready && !can(PROJECT_KEYS.clientPreview) ? <Alert tone="danger">{t('owner.preview.denied')}</Alert> : <Suspense fallback={null}><PortalPreview projectId={id} /></Suspense>}
    </>
  );
}
