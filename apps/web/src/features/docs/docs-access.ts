import { ALL_PROJECT_KEYS } from '@arweqah-platform/shared';

/** A section of the manual as the build script writes it (`scripts/build-user-manual.mjs`). */
export interface ManualSection {
  id: string;
  group: number;
  title: string;
  /** Any of these permissions opens the section; none = every signed-in person. */
  permissions: string[];
  /** Keys a person holds in their team role of a project (`projects.plan.view`): any of them also opens the section (the tabs of a project). */
  projectKeys: string[];
  /** A project tab opens only for a person who can open the projects page at all. */
  gate: string | null;
  /** The page-visibility key: a role the page is hidden from does not see the section either. */
  page: string | null;
  /** The page works only while platform admin mode is on. */
  adminMode: boolean;
  blocks: Block[];
}

export type Inline = string | { code: string } | { bold: string } | { perm: { key: string; label: string } } | { img: { alt: string; src: string } };
export type Block =
  | { h: 3 | 4; i: Inline[] }
  | { p: Inline[] }
  | { ul: Inline[][] }
  | { ol: Inline[][] }
  | { table: { head: Inline[][]; rows: Inline[][][] } }
  | { note: Inline[][] };

export interface Manual {
  title: string;
  intro: Block[];
  groups: string[];
  sections: ManualSection[];
}

/** The sections a person may read: they hold one of the page's permissions and no role hides the page from them. */
export function visibleSections(sections: ManualSection[], can: (permission: string) => boolean, hiddenPages: readonly string[], projectKeys: ReadonlySet<string> = new Set()): ManualSection[] {
  const opens = (s: ManualSection) => (s.projectKeys.length ? s.permissions.some(can) || s.projectKeys.some((k) => projectKeys.has(k)) : s.permissions.length === 0 || s.permissions.some(can)) && (!s.gate || can(s.gate));
  return sections.filter((s) => opens(s) && !(s.page && hiddenPages.includes(s.page)));
}

/** The project key a code in a table names (`plan.edit_plan`, `projects.costs.import` or, inside the section's own tab, `budget_add`), or null when it is not one. */
function projectKeyOf(code: string, section: string): string | null {
  const parts = code.replace(/^projects\./, '').split('.');
  const full = parts.length === 2 ? `projects.${parts[0]}.${parts[1]}` : parts.length === 1 ? `projects.${section}.${parts[0]}` : null;
  return full && ALL_PROJECT_KEYS.includes(full) ? full : null;
}

const codesOf = (cell: Inline[]): string[] => cell.flatMap((n) => (typeof n === 'object' && 'code' in n ? [n.code] : []));

/**
 * A person who reaches a project tab only through their role in a project sees the explanation of what that role may do: the table
 * rows whose keys the role does not hold are left out (a row with no project key stays). Someone who holds the platform key sees it all.
 */
export function narrowToRole(section: ManualSection, heldProjectKeys: ReadonlySet<string>, can: (permission: string) => boolean): ManualSection {
  const tab = section.projectKeys[0]?.split('.')[1];
  if (!tab || section.permissions.some(can)) return section;
  const keep = (row: Inline[][]): boolean => {
    const keys = row.flatMap(codesOf).map((c) => projectKeyOf(c, tab)).filter((k): k is string => k !== null);
    return keys.length === 0 || keys.some((k) => heldProjectKeys.has(k));
  };
  return { ...section, blocks: section.blocks.map((b) => ('table' in b ? { table: { ...b.table, rows: b.table.rows.filter(keep) } } : b)) };
}

const textOf = (nodes: Inline[]): string => nodes.map((n) => (typeof n === 'string' ? n : 'code' in n ? n.code : 'bold' in n ? n.bold : 'perm' in n ? n.perm.label : n.img.alt)).join('');

/** Plain text of one block (for the search box). */
function blockText(b: Block): string {
  if ('p' in b) return textOf(b.p);
  if ('h' in b) return textOf(b.i);
  if ('ul' in b) return b.ul.map(textOf).join(' ');
  if ('ol' in b) return b.ol.map(textOf).join(' ');
  if ('note' in b) return b.note.map(textOf).join(' ');
  return [...b.table.head, ...b.table.rows.flat()].map(textOf).join(' ');
}

/** Plain text of a section, lower case. */
export const plainText = (s: ManualSection): string => `${s.title} ${s.blocks.map(blockText).join(' ')}`.toLowerCase();
