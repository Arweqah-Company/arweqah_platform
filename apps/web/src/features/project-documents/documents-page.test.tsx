import { CorePermission, type ProjectDocumentDto } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { me, server } from '../../../test/msw';
import { renderPage } from '../../../test/render';
import { DocumentsPage } from './documents-page';

beforeEach(() => window.localStorage.clear());

const doc = (over: Partial<ProjectDocumentDto> = {}): ProjectDocumentDto => ({ id: 'd1', code: '0.1', mainSection: 0, name: 'ميثاق المشروع', description: 'وثيقة إطلاق المشروع', required: true, ...over });

function openPage(keys: string[] = [CorePermission.ProjectDocumentsView], docs: ProjectDocumentDto[] = [doc(), doc({ id: 'd2', code: '3.1', mainSection: 3, name: 'الميزانية المعتمدة', description: null, required: false })]) {
  window.localStorage.setItem('view:project-documents', 'table');
  const sent: { method: string; url: string }[] = [];
  const person = me(keys.map((key) => ({ key, scope: 'all' as const })));
  server.use(
    http.get('*/api/me', () => HttpResponse.json(person)),
    http.get('*/api/project-documents', () => HttpResponse.json(docs)),
    http.delete('*/api/project-documents/:id', ({ request }) => { sent.push({ method: 'DELETE', url: request.url }); return new HttpResponse(null, { status: 204 }); }),
  );
  renderPage(<DocumentsPage />);
  return { sent };
}

describe('The document types page (FR-259)', () => {
  it('lists the types with their main section, description and a badge for required and optional', async () => {
    openPage();
    const row = (await screen.findByText('ميثاق المشروع')).closest('tr') as HTMLElement;
    expect(within(row).getByText('إدارة المشروع والحوكمة')).toBeInTheDocument();
    expect(within(row).getByText('إلزامي')).toBeInTheDocument();
    const other = screen.getByText('الميزانية المعتمدة').closest('tr') as HTMLElement;
    expect(within(other).getByText('اختياري')).toBeInTheDocument();
    expect(within(other).getByText('الإدارة المالية')).toBeInTheDocument();
  });

  it('shows section chips with their counts, no number prefix, and filters by the chosen one', async () => {
    openPage();
    await screen.findByText('ميثاق المشروع');
    const chips = screen.getByRole('group', { name: 'القسم الرئيسي' });
    expect(within(chips).getByRole('button', { name: /الكل/ })).toHaveAttribute('aria-pressed', 'true');
    expect(within(chips).getByRole('button', { name: /الكل\s*2/ })).toBeInTheDocument();
    const finance = within(chips).getByRole('button', { name: /الإدارة المالية\s*1/ });
    expect(finance.textContent).not.toMatch(/03/);
    fireEvent.click(finance);
    expect(finance).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(screen.queryByText('ميثاق المشروع')).not.toBeInTheDocument());
    expect(screen.getByText('الميزانية المعتمدة')).toBeInTheDocument();
  });

  it('shows 14 rows, then 20 more each time «show more» is pressed', async () => {
    const many = Array.from({ length: 40 }, (_, i) => doc({ id: `d${i}`, code: `0.${i}`, name: `وثيقة رقم ${i}` }));
    openPage([CorePermission.ProjectDocumentsView], many);
    await screen.findByText('وثيقة رقم 0');
    expect(screen.getAllByRole('row')).toHaveLength(15);
    expect(screen.getByText('عرض 14 من 40')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /عرض المزيد/ }));
    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(35));
    fireEvent.click(screen.getByRole('button', { name: /عرض المزيد/ }));
    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(41));
    expect(screen.queryByRole('button', { name: /عرض المزيد/ })).not.toBeInTheDocument();
    expect(screen.getByText('عرض 40 من 40')).toBeInTheDocument();
  });

  it('shows the page subtitle, not the name of the description column', async () => {
    openPage();
    await screen.findByText('ميثاق المشروع');
    expect(screen.getByText('أنواع الوثائق التي تُرفع داخل كل مشروع')).toBeInTheDocument();
  });

  it('searches by name, description or section', async () => {
    openPage();
    await screen.findByText('ميثاق المشروع');
    fireEvent.change(screen.getByRole('searchbox', { name: 'بحث في المسندات' }), { target: { value: 'المالية' } });
    await waitFor(() => expect(screen.queryByText('ميثاق المشروع')).not.toBeInTheDocument());
    expect(screen.getByText('الميزانية المعتمدة')).toBeInTheDocument();
  });

  it('shows the add and the row buttons only for the person who holds each key, and opens the details on a row click', async () => {
    openPage();
    fireEvent.click(await screen.findByText('ميثاق المشروع'));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('0.1')).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'تعديل' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /إضافة مسند/ })).not.toBeInTheDocument();
  });

  it('asks before deleting and sends the delete when confirmed', async () => {
    const { sent } = openPage([CorePermission.ProjectDocumentsView, CorePermission.ProjectDocumentsDelete]);
    await screen.findByText('الميزانية المعتمدة');
    const deletes = await screen.findAllByRole('button', { name: 'حذف' });
    fireEvent.click(deletes[deletes.length - 1] as HTMLElement);
    const confirm = await screen.findByRole('dialog');
    fireEvent.click(within(confirm).getByRole('button', { name: 'حذف' }));
    await waitFor(() => expect(sent.some((s) => s.method === 'DELETE' && s.url.endsWith('/api/project-documents/d2'))).toBe(true));
  });
});
