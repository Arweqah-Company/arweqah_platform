import type { ProjectRequestDto } from '@arweqah-platform/shared';
import { History } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDateTime } from '@/shared/lib/format-date';
import { Badge, Button, Dialog } from '@/shared/ui';

const SHOWN = 5;
type Action = ProjectRequestDto['actions'][number];

const person = (p: Action['actor'], lang: string) => (p ? (lang === 'ar' ? p.nameAr : p.nameEn) || p.nameAr : null);

/** The entries, newest first: what was done, by whom, on which side and when. */
function Entries({ actions }: { actions: Action[] }) {
  const { t, i18n } = useTranslation('projects');
  return (
    <ul className="flex flex-col gap-1.5">
      {actions.map((a) => (
        <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="flex flex-col"><b>{t(`requests.action.${a.action}`, { ...a.params, step: a.params.step ? t(`requests.step.${a.params.step}`) : '' })}</b><span className="text-xs text-muted">{a.side === 'owner' && a.actor ? t('requests.recordedBy', { name: person(a.actor, i18n.language), via: t(`requests.viaOf.${a.params.via ?? 'other'}`) }) : (person(a.actor, i18n.language) ?? a.params.by ?? '—')}{a.params.note ? ` · ${a.params.note}` : ''}{a.params.reason ? ` · ${a.params.reason}` : ''}</span></span>
          <span className="flex items-center gap-2"><Badge tone={a.side === 'owner' ? 'warning' : 'info'}>{t(`requests.holder.${a.side}`)}</Badge><span dir="ltr" className="text-xs">{formatDateTime(a.at)}</span></span>
        </li>
      ))}
    </ul>
  );
}

/** The window with the log: the latest five, and «Show more» adds five each time. */
function LogDialog({ actions, onClose }: { actions: Action[]; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const [count, setCount] = useState(SHOWN);
  return (
    <Dialog open wide onOpenChange={(o) => !o && onClose()} title={t('requests.log')}>
      <Entries actions={actions.slice(0, count)} />
      {actions.length > count && <Button variant="ghost" className="mt-3 self-start" onClick={() => setCount(count + SHOWN)}>{t('requests.logMore', { n: actions.length - count })}</Button>}
    </Dialog>
  );
}

/** The action log of a request: the title with a «View» button beside it that opens the window with the latest entries. */
export function ActionLog({ request }: { request: ProjectRequestDto }) {
  const { t } = useTranslation('projects');
  const [open, setOpen] = useState(false);
  if (request.actions.length === 0) return null;
  const newest = [...request.actions].reverse();
  return (
    <section aria-label={t('requests.log')} className="mt-4 rounded-2xl border border-neutral-200 p-3">
      <div className="flex items-center justify-between gap-2">
        <b className="text-sm">{t('requests.log')}</b>
        <Button variant="soft" size="sm" onClick={() => setOpen(true)}><History className="size-4" aria-hidden />{t('requests.logOpen')}</Button>
      </div>
      {open && <LogDialog actions={newest} onClose={() => setOpen(false)} />}
    </section>
  );
}
