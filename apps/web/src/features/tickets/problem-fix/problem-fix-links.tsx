import type { ProblemFixRunDto } from '@arweqah-platform/shared';
import { ExternalLink } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { logEntryUrl } from './stages';

function PrLink({ label, number, url }: { label: string; number: number | null; url: string | null }) {
  if (!number || !url) return null;
  return (
    <a href={url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-link underline-offset-2 hover:underline">
      {label} <span dir="ltr">#{number}</span>
      <ExternalLink className="size-4 rtl:-scale-x-100" aria-hidden />
    </a>
  );
}

/** The pull requests of a run and the entry it wrote in the fixes log; only what the run really has (nothing is made up). */
export function FixLinks({ run }: { run: ProblemFixRunDto }) {
  const { t } = useTranslation('tickets');
  const entryUrl = logEntryUrl(run);
  if (!run.devPrNumber && !run.livePrNumber && !run.logEntry) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
      <PrLink label={t('fix.devPr')} number={run.devPrNumber} url={run.devPrUrl} />
      <PrLink label={t('fix.livePr')} number={run.livePrNumber} url={run.livePrUrl} />
      {run.logEntry && (
        <span className="inline-flex flex-wrap items-center gap-1">
          <span className="text-muted">{t('fix.logEntry')}:</span>
          {entryUrl ? <a href={entryUrl} target="_blank" rel="noreferrer noopener" dir="ltr" className="break-all text-link underline-offset-2 hover:underline">{run.logEntry}</a> : <span dir="ltr" className="break-all">{run.logEntry}</span>}
        </span>
      )}
    </div>
  );
}
