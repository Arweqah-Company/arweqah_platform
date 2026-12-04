import { ArrowDownToLine, ArrowUpToLine, ArrowLeftRight, Copy, IndentDecrease, IndentIncrease, Redo2, Trash2, Undo2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Ribbon, RibbonButton } from '@/shared/ui';

export interface EditRibbonProps {
  hasSelection: boolean;
  canUndo: boolean;
  canRedo: boolean;
  can: { create: boolean; move: boolean; delete: boolean; undo: boolean };
  actions: { undo: () => void; redo: () => void; insertBelow: () => void; insertAbove: () => void; duplicate: () => void; swap: () => void; indent: () => void; outdent: () => void; remove: () => void };
}

/** The ribbon of the edit mode (rows): undo and redo, insert below / above, duplicate, swap two rows, indent and outdent, delete the ticked rows. Each button shows only with its key and explains itself on hover. */
export function EditRibbon({ hasSelection, canUndo, canRedo, can, actions }: EditRibbonProps) {
  const { t } = useTranslation('projects');
  const b = (id: string) => ({ label: t(`plan.edit.ribbon.${id}`), tip: t(`plan.edit.tip.${id}`) });
  return (
    <Ribbon
      label={t('plan.edit.ribbon.label')}
      value="rows"
      onChange={() => undefined}
      tabs={[{
        id: 'rows', label: t('plan.edit.ribbon.rows'),
        groups: [
          { id: 'edit', label: t('plan.edit.ribbon.editGroup'), children: can.undo && (<><RibbonButton icon={Undo2} {...b('undo')} disabled={!canUndo} onClick={actions.undo} /><RibbonButton icon={Redo2} {...b('redo')} disabled={!canRedo} onClick={actions.redo} /></>) },
          { id: 'insert', label: t('plan.edit.ribbon.insertGroup'), children: can.create && (<><RibbonButton icon={ArrowDownToLine} {...b('insertBelow')} disabled={!hasSelection} onClick={actions.insertBelow} /><RibbonButton icon={ArrowUpToLine} {...b('insertAbove')} disabled={!hasSelection} onClick={actions.insertAbove} /><RibbonButton icon={Copy} {...b('duplicate')} disabled={!hasSelection} onClick={actions.duplicate} /></>) },
          { id: 'structure', label: t('plan.edit.ribbon.structureGroup'), children: can.move && (<><RibbonButton icon={ArrowLeftRight} {...b('swap')} onClick={actions.swap} /><RibbonButton icon={IndentIncrease} {...b('indent')} disabled={!hasSelection} onClick={actions.indent} /><RibbonButton icon={IndentDecrease} {...b('outdent')} disabled={!hasSelection} onClick={actions.outdent} /></>) },
          { id: 'delete', label: t('plan.edit.ribbon.deleteGroup'), children: can.delete && <RibbonButton icon={Trash2} {...b('remove')} tone="danger" disabled={!hasSelection} onClick={actions.remove} /> },
        ].filter((g) => !!g.children),
      }]}
    />
  );
}
