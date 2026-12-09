import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { server } from '../../../../test/msw';
import { forgetTourProject, projectTabRoute } from './project-tour-route';

let calls = 0;
const projects = (rows: { id: string }[]) => server.use(http.get('*/api/projects', () => { calls += 1; return HttpResponse.json(rows); }));

describe('the tour opens a project’s tab inside a real project (FR-67)', () => {
  beforeEach(() => { calls = 0; forgetTourProject(); });

  it('goes to the tab of the first project the person can open', async () => {
    projects([{ id: 'p1' }, { id: 'p2' }]);
    expect(await projectTabRoute('requests')()).toBe('/projects/p1/requests');
    expect(await projectTabRoute('')()).toBe('/projects/p1');
    expect(await projectTabRoute('settings?tab=owner')()).toBe('/projects/p1/settings?tab=owner');
  });

  it('asks the API once for all the steps of one tour', async () => {
    projects([{ id: 'p1' }]);
    await Promise.all([projectTabRoute('plan')(), projectTabRoute('costs')(), projectTabRoute('chat')()]);
    expect(calls).toBe(1);
  });

  it('has no page when the person sees no project, so the step is left out', async () => {
    projects([]);
    expect(await projectTabRoute('plan')()).toBeNull();
  });
});
