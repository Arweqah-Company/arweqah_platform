import { describe, expect, it } from 'vitest';
import { FEATURES } from '@/app/features';
import ar from './content/manual.ar.json';
import en from './content/manual.en.json';
import { narrowToRole, plainText, visibleSections, type ManualSection } from './docs-access';

const section = (over: Partial<ManualSection>): ManualSection => ({ id: 'x', group: 0, title: 'T', permissions: [], projectKeys: [], gate: null, page: null, adminMode: false, blocks: [], ...over });

describe('visibleSections (the manual shows each person only the pages they may open)', () => {
  const all = [section({ id: 'open' }), section({ id: 'tasks', permissions: ['tasks.view'], page: 'tasks' }), section({ id: 'roles', permissions: ['roles.view'], page: 'roles' })];

  it('shows sections without a permission to everyone', () => {
    expect(visibleSections(all, () => false, []).map((s) => s.id)).toEqual(['open']);
  });
  it('shows a section when the person holds its permission', () => {
    expect(visibleSections(all, (p) => p === 'tasks.view', []).map((s) => s.id)).toEqual(['open', 'tasks']);
  });
  it('hides a section whose page an administrator hid from the person', () => {
    expect(visibleSections(all, () => true, ['tasks']).map((s) => s.id)).toEqual(['open', 'roles']);
  });
  it('finds words in a section for the search box', () => {
    const s = section({ title: 'Tickets', blocks: [{ table: { head: [['Field']], rows: [[[{ code: 'tickets.create' }]]] } }] });
    expect(plainText(s)).toContain('tickets.create');
  });
});

describe('the manual follows the navigation of the app', () => {
  const nav = FEATURES.flatMap((f) => f.nav ?? []);
  it('has the same sections in both languages', () => {
    expect(ar.sections.map((s) => s.id)).toEqual(en.sections.map((s) => s.id));
  });
  it('a section tied to a page the menu gates with a permission carries that permission', () => {
    for (const s of en.sections) {
      const item = nav.find((n) => n.pageKey && n.pageKey === s.page);
      if (item?.permission) expect([...s.permissions, s.gate], s.id).toContain(item.permission);
    }
  });
});

describe('the tabs of a project follow the person\'s role in the project (FR-288)', () => {
  const plan = section({ id: 'project-plan', permissions: ['projects.plan.view'], projectKeys: ['projects.plan.view'], gate: 'projects.view', page: 'projects', blocks: [{ table: { head: [['What'], ['Key']], rows: [[['Edit'], [{ code: 'plan.edit_plan' }]], [['Update progress'], [{ code: 'plan.edit_progress' }]], [['A rule'], ['no key here']]] } }] });

  it('opens a tab for a role that holds the tab key even without the platform key', () => {
    expect(visibleSections([plan], (p) => p === 'projects.view', [], new Set(['projects.plan.view'])).map((s) => s.id)).toEqual(['project-plan']);
    expect(visibleSections([plan], () => false, [], new Set(['projects.plan.view']))).toEqual([]);
    expect(visibleSections([plan], (p) => p === 'projects.view', [], new Set(['projects.costs.view']))).toEqual([]);
  });
  it('leaves out the rows whose keys the role does not hold, and keeps rows with no key', () => {
    const rows = (narrowToRole(plan, new Set(['projects.plan.view', 'projects.plan.edit_progress']), () => false).blocks[0] as { table: { rows: unknown[] } }).table.rows;
    expect(rows).toHaveLength(2);
    expect(JSON.stringify(rows)).not.toContain('edit_plan');
  });
  it('shows every row to someone who holds the platform key', () => {
    expect(narrowToRole(plan, new Set(), (p) => p === 'projects.plan.view')).toBe(plan);
  });
  it('has a section for each project tab, each tied to its own key', () => {
    const ids = en.sections.filter((s) => s.projectKeys.length).map((s) => s.id);
    expect(ids).toEqual(expect.arrayContaining(['project-overview', 'project-plan', 'project-requests', 'project-costs', 'project-payments', 'project-records', 'project-reports', 'project-targets', 'project-files', 'project-stakeholders', 'project-chat', 'project-settings', 'project-portal']));
  });
});
