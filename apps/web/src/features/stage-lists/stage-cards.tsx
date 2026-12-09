import { PROJECT_STAGES, type StageListDto } from '@arweqah-platform/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shared/ui';
import { useStageHeading } from './stage-list';
import { StageRowActions, type StageDialogState } from './stage-row-actions';
import { useLinkLine } from './stage-link-line';

const VISIBLE = 5;

export interface StageGroup { stage: number; items: StageListDto[] }

/** The items grouped by stage; with a search or a filter on, the stages left without an item are dropped. */
export function groupByStage(items: StageListDto[], narrowed: boolean): StageGroup[] {
  const groups = PROJECT_STAGES.map((s) => ({ stage: s.number as number, items: items.filter((i) => i.stage === s.number) }));
  return narrowed ? groups.filter((g) => g.items.length > 0) : groups;
}

function StageItem({ item, onOpen }: { item: StageListDto; onOpen: (state: StageDialogState) => void }) {
  const line = useLinkLine();
  return (
    <li className="flex items-start justify-between gap-2 border-t border-neutral-200 py-2.5 first:border-t-0">
      <button type="button" onClick={() => onOpen({ kind: 'details', item })} className="min-w-0 rounded-md text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-petrol-800">
        <span className="block text-sm font-bold">{item.name}</span>
        <span className="block text-xs text-muted">{line(item)}</span>
      </button>
      <div className="flex shrink-0 items-center"><StageRowActions item={item} onOpen={onOpen} /></div>
    </li>
  );
}

/** One stage of the project and its items: the first five, then a button for the rest. */
export function StageCard({ group, onOpen }: { group: StageGroup; onOpen: (state: StageDialogState) => void }) {
  const { t } = useTranslation('stage-lists');
  const heading = useStageHeading();
  const [all, setAll] = useState(false);
  const shown = all ? group.items : group.items.slice(0, VISIBLE);
  const rest = group.items.length - shown.length;
  return (
    <section aria-label={heading(group.stage)} className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold">{heading(group.stage)}</h2>
        <Badge tone="neutral">{t('itemsCount', { count: group.items.length })}</Badge>
      </div>
      {group.items.length === 0 ? <p className="py-2 text-sm text-muted">{t('stageEmpty')}</p> : <ul>{shown.map((i) => <StageItem key={i.id} item={i} onOpen={onOpen} />)}</ul>}
      {rest > 0 && <button type="button" onClick={() => setAll(true)} className="self-center rounded-md text-sm text-link hover:underline">{t('showMore', { count: rest })}</button>}
      {all && group.items.length > VISIBLE && <button type="button" onClick={() => setAll(false)} className="self-center rounded-md text-sm text-link hover:underline">{t('showLess')}</button>}
    </section>
  );
}
