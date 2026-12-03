import { projectKeyOf, type ProjectKeyDef, type ProjectKeySection } from '@arweqah-platform/shared';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shared/ui';

interface Names { section: (s: ProjectKeySection) => string; key: (k: ProjectKeyDef) => string }

/** The keys of the catalog a person typed in the search box: by the label, the key itself or the name of its section (in both languages). */
export function matchingKeys(section: ProjectKeySection, term: string): ProjectKeyDef[] {
  const needle = term.trim().toLowerCase();
  if (!needle) return section.keys;
  const inSection = [section.nameAr, section.nameEn].some((n) => n.toLowerCase().includes(needle));
  return section.keys.filter((k) => inSection || [k.labelAr, k.labelEn, projectKeyOf(section.id, k.id)].some((v) => v.toLowerCase().includes(needle)));
}

function KeyRow({ code, label, kind, checked, disabled, onToggle }: { code: string; label: string; kind: string; checked: boolean; disabled: boolean; onToggle: (on: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 border-t border-neutral-200 px-4 py-2.5 has-[:disabled]:cursor-default">
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-2 text-sm">{label}<Badge>{kind}</Badge></span>
        <span dir="ltr" className="text-start text-xs text-muted">{code}</span>
      </span>
      <input type="checkbox" className="size-5 shrink-0 accent-petrol-800" checked={checked} disabled={disabled} onChange={(e) => onToggle(e.target.checked)} />
    </label>
  );
}

function SectionFold({ section, rows, held, names, open, disabled, onToggle }: { section: ProjectKeySection; rows: ProjectKeyDef[]; held: Set<string>; names: Names; open: boolean; disabled: boolean; onToggle: (key: string, on: boolean) => void }) {
  const { t } = useTranslation('project-roles');
  const on = section.keys.filter((k) => held.has(projectKeyOf(section.id, k.id))).length;
  return (
    <details open={open || undefined} className="group overflow-hidden rounded-[var(--radius-control)] border border-neutral-200 bg-white">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 bg-neutral-50 px-4 py-3 font-bold group-open:border-b group-open:border-neutral-200">
        <span>{names.section(section)}</span>
        <Badge tone={on ? 'info' : 'neutral'}>{`${on}/${section.keys.length}`}</Badge>
      </summary>
      {rows.map((k) => {
        const code = projectKeyOf(section.id, k.id);
        return <KeyRow key={code} code={code} label={names.key(k)} kind={t(`kinds.${k.kind}`)} checked={held.has(code)} disabled={disabled} onToggle={(on) => onToggle(code, on)} />;
      })}
    </details>
  );
}

/** The catalog of team keys grouped by section: a fold per section with its on/total badge, a row per key with its kind and its code. A search opens the sections that match. */
export function RoleKeysMatrix({ sections, held, term, disabled, onToggle }: { sections: ProjectKeySection[]; held: Set<string>; term: string; disabled: boolean; onToggle: (key: string, on: boolean) => void }) {
  const { t, i18n } = useTranslation('project-roles');
  const ar = i18n.language === 'ar';
  const names: Names = { section: (s) => (ar ? s.nameAr : s.nameEn), key: (k) => (ar ? k.labelAr : k.labelEn) };
  const shown = sections.map((s) => ({ section: s, rows: matchingKeys(s, term) })).filter((x) => x.rows.length > 0);
  if (shown.length === 0) return <p className="text-sm text-muted">{t('noKeyResult')}</p>;
  return <div className="flex flex-col gap-2">{shown.map(({ section, rows }) => <SectionFold key={section.id} section={section} rows={rows} held={held} names={names} open={term.trim() !== ''} disabled={disabled} onToggle={onToggle} />)}</div>;
}
