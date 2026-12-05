import * as Menu from '@radix-ui/react-dropdown-menu';
import { ArrowDown, ArrowUp, CornerDownRight, Plus } from 'lucide-react';
import { PLAN_TONES, type PlanTone } from '@arweqah-platform/shared';
import { Fragment } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { TrashBin } from '@/shared/ui/trash-bin-icon';
import { TONE_STYLE, toneLabel } from '../plan-tones';
import type { EditableTableProps } from './editable-table';

export interface RowMenuAt {
  index: number;
  x: number;
  y: number;
}

const ITEM = 'flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm outline-none data-[highlighted]:bg-neutral-50 data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50';

interface MenuItem {
  key: 'addUnder' | 'addAfter' | 'moveUp' | 'moveDown' | 'delete';
  icon: typeof Plus;
  run: () => void;
  danger?: boolean;
}

/** What the menu of a row offers: each action only when its key is held (and «under» only above the last level). */
function rowMenuItems(props: EditableTableProps, i: number): MenuItem[] {
  const can = props.can ?? { create: true, move: true, delete: true };
  const level = (props.rows[i] as { level: number }).level;
  const all: [boolean, MenuItem][] = [
    [can.create && level < props.lastLevel, { key: 'addUnder', icon: CornerDownRight, run: () => props.onAddChild(i) }],
    [can.create, { key: 'addAfter', icon: Plus, run: () => props.onAddSibling(i) }],
    [can.move, { key: 'moveUp', icon: ArrowUp, run: () => props.onMove(i, -1) }],
    [can.move, { key: 'moveDown', icon: ArrowDown, run: () => props.onMove(i, 1) }],
    [can.delete, { key: 'delete', icon: TrashBin, run: () => props.onDelete(i), danger: true }],
  ];
  return all.filter(([on]) => on).map(([, item]) => item);
}

/** The menu a right click opens on a row: add under, add after, move, delete, each only for who holds its key. The menu hangs from an invisible anchor placed at the pointer. */
export function RowContextMenu({ at, props, onClose }: { at: RowMenuAt | null; props: EditableTableProps; onClose: () => void }) {
  const { t } = useTranslation('projects');
  const row = at ? props.rows[at.index] : undefined;
  if (!at || !row) return null;
  const items = rowMenuItems(props, at.index);
  const i = at.index;
  return (
    <Menu.Root open onOpenChange={(o) => !o && onClose()} modal={false}>
      {createPortal(<Menu.Trigger asChild><span aria-hidden className="fixed size-0" ref={(el) => { el?.style.setProperty('left', `${at.x}px`); el?.style.setProperty('top', `${at.y}px`); }} /></Menu.Trigger>, document.body)}
      <Menu.Portal>
        <Menu.Content aria-label={t('plan.edit.rowMenu')} sideOffset={2} align="start" collisionPadding={12} className="animate-fade-in z-50 max-h-[var(--radix-dropdown-menu-content-available-height)] w-56 overflow-y-auto rounded-2xl border border-neutral-200 bg-white p-2 shadow-xl shadow-ink/10">
          {items.map((item) => <Fragment key={item.key}>{item.danger && <Menu.Separator className="my-1 h-px bg-neutral-200" />}<Menu.Item className={`${ITEM} ${item.danger ? 'text-danger-text' : ''}`} onSelect={item.run}><item.icon className="size-4 text-muted" aria-hidden />{t(`plan.edit.${item.key}`)}</Menu.Item></Fragment>)}
          {props.tones && <ToneItems tones={props.tones} index={i} current={row.tone} />}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

/** The colour part of the menu: a swatch and the name of each colour (a tick on the row's own), «no colour» and «name the colours…». */
function ToneItems({ tones, index, current }: { tones: NonNullable<EditableTableProps['tones']>; index: number; current: PlanTone | null }) {
  const { t } = useTranslation('projects');
  return (
    <>
      <Menu.Separator className="my-1 h-px bg-neutral-200" />
      <Menu.Label className="px-3 py-1 text-xs text-muted">{t('plan.tone.tone_label')}</Menu.Label>
      {PLAN_TONES.map((k) => (
        <Menu.CheckboxItem key={k} checked={current === k} className={ITEM} onSelect={() => tones.paint(index, k)}>
          <i aria-hidden className={`size-4 rounded-sm ${TONE_STYLE[k].swatch}`} />
          {toneLabel(k, tones.names, (x) => t(`plan.tone.${x}`))}
        </Menu.CheckboxItem>
      ))}
      <Menu.Item className={ITEM} onSelect={() => tones.paint(index, null)}>{t('plan.tone.none')}</Menu.Item>
      <Menu.Item className={ITEM} onSelect={tones.rename}>{t('plan.tone.rename')}</Menu.Item>
    </>
  );
}
