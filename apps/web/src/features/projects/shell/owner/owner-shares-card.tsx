import { OWNER_SHARE_SECTIONS, type OwnerShareDto, type OwnerShareSection } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { errorMessage } from '@/shared/lib/error-message';
import { formatNumber } from '@/shared/lib/format-number';
import { Alert, Badge, Button, SectionCard, Switch } from '@/shared/ui';
import { useOwnerShares, useSetOwnerShares } from '../../api';

/** The edit of the shared sections: what is chosen now (the saved ones until the person changes something), whether it differs, and the save. */
function useSharesEdit(projectId: string) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const shares = useOwnerShares(projectId, true);
  const save = useSetOwnerShares(projectId);
  const [edit, setEdit] = useState<OwnerShareSection[] | null>(null);
  const sections = shares.data?.sections ?? [];
  const current = sections.filter((s) => s.shared).map((s) => s.section);
  const chosen = edit ?? current;
  const submit = async () => {
    try {
      await save.mutateAsync({ sections: chosen });
      setEdit(null);
      toast.success(t('owner.shares.saved'));
    } catch (error) {
      toast.error(errorMessage(tc, error));
    }
  };
  return { shares, sections, chosen, setChosen: setEdit, saving: save.isPending, submit, changed: chosen.length !== current.length || chosen.some((s) => !current.includes(s)) };
}

/** One section: its name and what it holds, and the switch (requests are shared one by one; a section not built yet says «coming soon»). */
function ShareLine({ share, on, canShare, onChange }: { share: OwnerShareDto; on: boolean; canShare: boolean; onChange: (on: boolean) => void }) {
  const { t } = useTranslation('projects');
  const name = t(`owner.shares.section.${share.section}`);
  let control = <Badge tone="neutral">{t('owner.shares.soon')}</Badge>;
  if (share.section === 'requests') control = <Badge tone="info">{t('owner.shares.perItem')}</Badge>;
  else if (share.available) control = <Switch label={name} checked={on} disabled={!canShare} onChange={onChange} />;
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 p-3">
      <div className="grid gap-0.5">
        <b className="text-sm">{name}</b>
        <span className="text-xs text-muted">{t(`owner.shares.hint.${share.section}`)}</span>
      </div>
      {control}
    </li>
  );
}

/** Settings → owner party, card 3 «what the owner party sees»: the ten sections, each shared or closed (closed by default). Requests are shared one by one in the requests tab; a section whose tab is not built yet cannot be switched on. */
export function OwnerSharesCard({ projectId, canShare }: { projectId: string; canShare: boolean }) {
  const { t } = useTranslation('projects');
  const { t: tc } = useTranslation();
  const { shares, sections, chosen, setChosen, saving, submit, changed } = useSharesEdit(projectId);
  const toggle = (section: OwnerShareSection, on: boolean) => setChosen(on ? [...chosen, section] : chosen.filter((s) => s !== section));
  return (
    <SectionCard
      id="owner-shares"
      title={t('owner.shares.title')}
      description={t('owner.shares.count', { n: formatNumber(chosen.length), m: formatNumber(OWNER_SHARE_SECTIONS.length) })}
      action={canShare && (
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setChosen(sections.filter((s) => s.available && s.section !== 'requests').map((s) => s.section))}>{t('owner.shares.all')}</Button>
          <Button variant="secondary" onClick={() => setChosen([])}>{t('owner.shares.none')}</Button>
          <Button disabled={!changed || saving} onClick={() => void submit()}>{t('owner.shares.save')}</Button>
        </div>
      )}
    >
      <div className="grid gap-2 sm:col-span-2">
        <Alert tone="info">{t('owner.shares.closedByDefault')}</Alert>
        {shares.error && <Alert tone="danger">{errorMessage(tc, shares.error)}</Alert>}
        <ul className="grid gap-2">{sections.map((s) => <ShareLine key={s.section} share={s} on={chosen.includes(s.section)} canShare={canShare} onChange={(on) => toggle(s.section, on)} />)}</ul>
      </div>
    </SectionCard>
  );
}
