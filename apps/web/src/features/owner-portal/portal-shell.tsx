import { Globe } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { setLanguage } from '@/core/i18n';
import { BrandLogo } from '@/shared/ui';

/** The frame of the owner party's portal: a quiet page of its own (logo, language button, the content), never the employees' sidebar or top bar. */
export function PortalShell({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  const { t, i18n } = useTranslation('owner-portal');
  return (
    <div className="flex min-h-screen flex-col bg-neutral-50 text-fg">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 bg-white px-5 py-3">
        <BrandLogo layout="horizontal" width={140} decorative />
        <div className="flex items-center gap-2">
          {aside}
          <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-button)] border border-neutral-200 px-3 text-sm hover:bg-neutral-50" onClick={() => setLanguage(i18n.language === 'ar' ? 'en' : 'ar')}>
            <Globe className="size-4" aria-hidden />
            {t('switchLanguage')}
          </button>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-4 py-8 sm:px-8" aria-label={t('portal')}>{children}</main>
    </div>
  );
}
