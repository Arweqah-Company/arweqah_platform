import { CorePermission, projectKeyOf, type LinkedTaskDto } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { me, server } from '../../../../test/msw';
import { renderRoute } from '../../../../test/render';
import { ItemTasksSummary } from './item-tasks';
import { teamAccess } from './requests/request-fixtures';

const VIEW = projectKeyOf('tasks', 'view');
const CREATE = projectKeyOf('tasks', 'create');
const task = (id: string, itemId: string, minutes: number): LinkedTaskDto => ({ id, number: 'TSK-000001', priority: 'medium', canLogTime: false, createdAt: '2026-12-28T08:00:00.000Z', createdBy: { id: 'u1', name: 'n' }, title: `مهمة ${id}`, status: 'todo', assignee: { id: 'u1', name: 'نورة' }, dueDate: '2026-12-31', estimateMinutes: null, loggedMinutes: minutes, canOpen: true, item: { kind: 'target', id: itemId, title: 'مستهدف' } });

function show(keys: string[], onCreate: (body: unknown) => void = () => undefined): void {
  server.use(
    http.get('*/api/me', () => HttpResponse.json(me([{ key: CorePermission.ProjectsTargetsView, scope: 'all' as const }]))),
    http.get('*/api/projects/p1/access', () => HttpResponse.json(teamAccess(keys))),
    http.get('*/api/projects/p1/tasks', () => HttpResponse.json({ items: [task('a', 't1', 60), task('b', 't1', 90), task('c', 'other', 600)], totalMinutes: 750 })),
    http.get('*/api/projects/p1/tasks/items', () => HttpResponse.json([{ kind: 'target', id: 't1', title: 'مستهدف التدريب' }])),
    http.get('*/api/projects/p1/tasks/assignees', () => HttpResponse.json([])),
    http.post('*/api/projects/p1/tasks', async ({ request }) => {
      onCreate(await request.json());
      return HttpResponse.json({ items: [], totalMinutes: 0 }, { status: 201 });
    }),
  );
  renderRoute([{ path: '/p', element: <ItemTasksSummary projectId="p1" kind="target" id="t1" title="التدريب" /> }], '/p');
}

describe('The tasks of a project item on its row (FR-299أ)', () => {
  it("counts only the item's tasks with their hours, and opens them", async () => {
    show([VIEW]);
    fireEvent.click(await screen.findByRole('button', { name: 'مهام «التدريب»' }));
    expect(screen.getByRole('button', { name: 'مهام «التدريب»', hidden: true })).toHaveTextContent('مهمتان · 2.5 س');
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText('مهمة a')).toBeInTheDocument();
    expect(within(dialog).queryByText('مهمة c')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'إضافة مهمة على «التدريب»' })).not.toBeInTheDocument();
  });

  it('adds a task with the item already chosen', async () => {
    show([VIEW, CREATE]);
    fireEvent.click(await screen.findByRole('button', { name: 'إضافة مهمة على «التدريب»' }));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(within(dialog).getByRole('combobox', { name: 'مرتبطة ببند' })).toHaveTextContent('مستهدف التدريب'));
    fireEvent.click(within(dialog).getByRole('combobox', { name: 'مرتبطة ببند' }));
    expect(await screen.findByRole('option', { name: /المشروع فقط/ })).toBeInTheDocument();
  });

  it('shows nothing to a role that does not read the tasks', async () => {
    show([]);
    await waitFor(() => expect(screen.queryByRole('button')).not.toBeInTheDocument());
  });
});
