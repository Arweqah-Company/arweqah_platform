import { CorePermission, type StageListDto } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { me, server } from '../../../test/msw';
import { renderPage } from '../../../test/render';
import { chooseOption } from '../../../test/select';
import { StagesPage } from './stages-page';

beforeEach(() => window.localStorage.clear());

const item = (over: Partial<StageListDto> = {}): StageListDto => ({ id: 's1', stage: 0, name: 'رفع ميثاق المشروع', linkKind: 'document', linkRef: '0.1', documentName: 'ميثاق المشروع', ...over });

function openPage(keys: string[] = [CorePermission.StageListsView], items: StageListDto[] = [item(), item({ id: 's2', stage: 1, name: 'اعتماد الخطة', linkKind: 'condition', linkRef: 'plan', documentName: null }), item({ id: 's3', stage: 2, name: 'متابعة أسبوعية', linkKind: 'none', linkRef: null, documentName: null })], view: 'table' | null = 'table') {
  if (view) window.localStorage.setItem('view:stage-lists', view);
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
    expect(within(row).getByText('التأسيس')).toBeInTheDocument();
    expect(within(row).getByText('ميثاق المشروع')).toBeInTheDocument();
    expect(within((screen.getByText('اعتماد الخطة')).closest('tr') as HTMLElement).getByText('الخطة فيها مخرج واحد على الأقل')).toBeInTheDocument();
    expect(within((screen.getByText('متابعة أسبوعية')).closest('tr') as HTMLElement).getByText('بلا ربط')).toBeInTheDocument();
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
    expect(screen.queryByRole('button', { name: 'بند جديد' })).not.toBeInTheDocument();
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
    fireEvent.click(await screen.findByRole('button', { name: 'بند جديد' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getAllByText(/المرحلة/).length).toBeGreaterThan(0);
    expect(within(dialog).getByPlaceholderText('مثال: العقد مرفوع')).toBeInTheDocument();
    expect(within(dialog).getAllByText(/الربط بشيء داخل المشروع/).length).toBeGreaterThan(0);
    expect(within(dialog).getByRole('button', { name: 'حفظ' })).toBeEnabled();
  });

  it('shows a card per stage by default, with each item and what it is linked to', async () => {
    openPage([CorePermission.StageListsView], undefined, null);
    const card = (await screen.findByRole('region', { name: '1. التأسيس' })) as HTMLElement;
    expect(within(card).getByText('1 بند')).toBeInTheDocument();
    expect(within(card).getByText('ملف مرفوع: ميثاق المشروع')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: '2. التخطيط' })).getByText('الخطة فيها مخرج واحد على الأقل')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: '3. التنفيذ' })).getByText('بلا ربط')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: '5. الإغلاق' })).toBeInTheDocument();
  });

  it('shows five items and a show-more button for the rest of a stage', async () => {
    const many = Array.from({ length: 8 }, (_, n) => item({ id: `m${n}`, name: `بند ${n}`, linkKind: 'none', linkRef: null, documentName: null }));
    openPage([CorePermission.StageListsView], many, null);
    const card = (await screen.findByRole('region', { name: '1. التأسيس' })) as HTMLElement;
    expect(within(card).getAllByRole('listitem')).toHaveLength(5);
    fireEvent.click(within(card).getByRole('button', { name: 'عرض المزيد (3)' }));
    expect(within(card).getAllByRole('listitem')).toHaveLength(8);
    fireEvent.click(within(card).getByRole('button', { name: 'عرض أقل' }));
    expect(within(card).getAllByRole('listitem')).toHaveLength(5);
  });

  it('opens the item from its card and puts the item name before the stage in the dialog', async () => {
    openPage([CorePermission.StageListsView, CorePermission.StageListsCreate], undefined, null);
    fireEvent.click(await screen.findByRole('button', { name: /رفع ميثاق المشروع/ }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'إغلاق' }));
    fireEvent.click(await screen.findByRole('button', { name: 'بند جديد' }));
    const dialog = await screen.findByRole('dialog', { name: 'بند جديد في قائمة مرحلة' });
    const [name, stage, link] = ['اسم البند', 'المرحلة', 'الربط بشيء داخل المشروع'].map((text) => within(dialog).getAllByText((c) => c.replace(' *', '') === text)[0] as HTMLElement) as [HTMLElement, HTMLElement, HTMLElement];
    expect(name.compareDocumentPosition(stage) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(stage.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe('The stage item form (FR-260)', () => {
  it('pressing save on an empty add window shows each problem under its own field and sends nothing; then it saves', async () => {
    const sent: unknown[] = [];
    server.use(http.post('*/api/stage-lists', async ({ request }) => { sent.push(await request.json()); return HttpResponse.json(item({ id: 'new' }), { status: 201 }); }));
    openPage([CorePermission.StageListsView, CorePermission.StageListsCreate]);
    fireEvent.click(await screen.findByRole('button', { name: 'بند جديد' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'حفظ' }));
    expect(await within(dialog).findByText('هذا الحقل مطلوب.')).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/البند/, { selector: 'input' })).toHaveAccessibleDescription('هذا الحقل مطلوب.');
    expect(within(dialog).getByLabelText(/^المرحلة/)).toHaveAccessibleDescription('اختر قيمة.');
    expect(sent).toHaveLength(0);
    fireEvent.change(within(dialog).getByPlaceholderText('مثال: العقد مرفوع'), { target: { value: 'بند جديد للاختبار' } });
    await chooseOption(within(dialog).getByLabelText(/^المرحلة/), '0');
    fireEvent.click(within(dialog).getByRole('button', { name: 'حفظ' }));
    await waitFor(() => expect(sent).toHaveLength(1));
  });
});
