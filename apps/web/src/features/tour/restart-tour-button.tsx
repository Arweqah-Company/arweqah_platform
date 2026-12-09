import { Compass, ListTree } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/ui/button';
import { useTourControls } from './tour-context';

/** «Restart the tour» (one step for each module) and «Detailed tour» (every step) for the profile page. */
export function RestartTourButton() {
  const { t } = useTranslation('tour');
  const { restart } = useTourControls();
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" onClick={() => void restart('general')}>
        <Compass className="size-4" aria-hidden />
        {t('restart')}
      </Button>
      <Button variant="secondary" onClick={() => void restart('general', 'all')}>
        <ListTree className="size-4" aria-hidden />
        {t('restartDetailed')}
      </Button>
    </div>
  );
}
