import { CorePermission, type StageListDto } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { me, server } from '../../../test/msw';
import { renderPage } from '../../../test/render';
import { StagesPage } from './stages-page';

beforeEach(() => window.localStorage.clear());

const item = (over: Partial<StageListDto> = {}): StageListDto => ({ id: 's1', stage: 0, name: 'رفع ميثاق المشروع', linkKind: 'document', linkRef: '0.1', documentName: 'ميثاق المشروع', ...over });

function openPage(keys: string[] = [CorePermission.StageListsView], items: StageListDto[] = [item(), item({ id: 's2', stage: 1, name: 'اعتماد الخطة', linkKind: 'condition', linkRef: 'plan', documentName: null }), item({ id: 's3', stage: 2, name: 'متابعة أسبوعية', linkKind: 'none', linkRef: null, documentName: null })]) {
  window.localStorage.setItem('view:stage-lists', 'table');
  const sent: { method: string; url: string }[] = [];
  const person = me(keys.map((key) => ({ key, scope: 'all' as const })));
  server.use(
    http.get('*/api/me', () => HttpResponse.json(person)),
    http.get('*/api/stage-lists', () => HttpResponse.json(items)),
    http.get('*/api/project-documents', () => HttpResponse.json([])),
    http.delete('*/api/stage-lists/:id', ({ request }) => { sent.push({ method: 'DELETE', url: request.url }); return new HttpResponse(null, { status: 204 }); }),
  );
  renderPage(<StagesPage />);
  return { sent };
}

describe('The stage lists page (FR-260)', () => {
  it('lists the items with their stage and what they are linked to', async () => {
    openPage();
    const row = (await screen.findByText('رفع ميثاق المشروع')).closest('tr') as HTMLElement;
    expect(within(row).getByText('1 - التأسيس')).toBeInTheDocument();
    expect(within(row).getByText('ميثاق المشروع')).toBeInTheDocument();
    expect(within((screen.getByText('اعتماد الخطة')).closest('tr') as HTMLElement).getByText('الخطة فيها مخرج واحد على الأقل')).toBeInTheDocument();
    expect(within((screen.getByText('متابعة أسبوعية')).closest('tr') as HTMLElement).getByText('بدون ربط')).toBeInTheDocument();
  });

  it('searches by item, stage or link', async () => {
    openPage();
    await screen.findByText('رفع ميثاق المشروع');
    fireEvent.change(screen.getByRole('searchbox', { name: 'بحث في قوائم المراحل' }), { target: { value: 'التخطيط' } });
    await waitFor(() => expect(screen.queryByText('رفع ميثاق المشروع')).not.toBeInTheDocument());
    expect(screen.getByText('اعتماد الخطة')).toBeInTheDocument();
  });

  it('hides add, edit and delete from a person who only holds the view key', async () => {
    openPage();
    await screen.findByText('رفع ميثاق المشروع');
    expect(screen.queryByRole('button', { name: 'إضافة بند' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'تعديل' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'حذف' })).not.toBeInTheDocument();
  });

  it('deletes an item after the confirmation', async () => {
    const { sent } = openPage([CorePermission.StageListsView, CorePermission.StageListsDelete]);
    await screen.findByText('رفع ميثاق المشروع');
    const buttons = await screen.findAllByRole('button', { name: 'حذف' });
    fireEvent.click(buttons[buttons.length - 1] as HTMLElement);
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'حذف' }));
    await waitFor(() => expect(sent.some((s) => s.method === 'DELETE' && s.url.endsWith('/api/stage-lists/s3'))).toBe(true));
  });

  it('shows the add dialog with the stage, the item and the link kind', async () => {
    openPage([CorePermission.StageListsView, CorePermission.StageListsCreate]);
    fireEvent.click(await screen.findByRole('button', { name: 'إضافة بند' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getAllByText(/المرحلة/).length).toBeGreaterThan(0);
    expect(within(dialog).getByPlaceholderText('مثال: رفع ميثاق المشروع')).toBeInTheDocument();
    expect(within(dialog).getAllByText(/مرتبط بـ/).length).toBeGreaterThan(0);
    expect(within(dialog).getByRole('button', { name: 'حفظ' })).toBeDisabled();
  });
});
