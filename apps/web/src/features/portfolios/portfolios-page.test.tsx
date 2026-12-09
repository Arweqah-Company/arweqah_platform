import { CorePermission, type PortfolioDto } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { me, server } from '../../../test/msw';
import { renderPage } from '../../../test/render';
import { chooseOption } from '../../../test/select';
import { PortfoliosPage } from './portfolios-page';

beforeEach(() => window.localStorage.clear());

const stats = { projects: 3, running: 2, avgProgress: 40, avgPlanned: 50, contractValue: 1000, spent: 250, onTrack: 1, atRisk: 1, offTrack: 1 };
const portfolio = (over: Partial<PortfolioDto> = {}): PortfolioDto => ({
  id: 'p1', orgNodeId: 'n1', nameAr: 'محفظة التمكين', nameEn: 'Empowerment', pathAr: 'قطاع › محفظة التمكين', pathEn: 'Sector › Empowerment', stats,
  managers: [{ userId: null, employeeId: 'e1', name: 'سارة أحمد', role: 'manager', source: 'org' }, { userId: 'u2', employeeId: null, name: 'منى علي', role: 'operations', source: 'extra' }, { userId: 'u3', employeeId: null, name: 'نور حسن', role: 'manager', source: 'extra' }], ...over,
});

function openPage(keys: string[] = [CorePermission.PortfoliosView], view: 'table' | null = 'table') {
  if (view) window.localStorage.setItem('view:portfolios', view);
  const sent: { method: string; url: string }[] = [];
  const person = me(keys.map((key) => ({ key, scope: 'all' as const })));
  server.use(
    http.get('*/api/me', () => HttpResponse.json(person)),
    http.get('*/api/portfolios', () => HttpResponse.json([portfolio()])),
    http.delete('*/api/portfolios/:id', ({ request }) => { sent.push({ method: 'DELETE', url: request.url }); return new HttpResponse(null, { status: 204 }); }),
  );
  renderPage(<PortfoliosPage />);
  return { sent };
}

describe('The portfolios page (FR-263)', () => {
  it('lists the portfolio with its head and operations manager; the numbers show only with the numbers key', async () => {
    openPage();
    const row = (await screen.findByText('محفظة التمكين')).closest('tr') as HTMLElement;
    expect(within(row).getByText(/سارة أحمد/)).toBeInTheDocument();
    expect(within(row).getByText('منى علي')).toBeInTheDocument();
    expect(within(row).queryByText('1,000')).not.toBeInTheDocument();
  });

  it('shows the numbers to a person who holds the numbers key', async () => {
    openPage([CorePermission.PortfoliosView, CorePermission.PortfoliosStats]);
    const row = (await screen.findByText('محفظة التمكين')).closest('tr') as HTMLElement;
    expect(await within(row).findByText('1,000')).toBeInTheDocument();
    expect(within(row).getByText('40%')).toBeInTheDocument();
  });

  it('searches by head name', async () => {
    openPage();
    await screen.findByText('محفظة التمكين');
    fireEvent.change(screen.getByRole('searchbox', { name: 'بحث في المحافظ' }), { target: { value: 'غير موجود' } });
    await waitFor(() => expect(screen.queryByText('محفظة التمكين')).not.toBeInTheDocument());
  });

  it('hides designate and end-designation from a person who only views', async () => {
    openPage();
    await screen.findByText('محفظة التمكين');
    expect(screen.queryByRole('button', { name: 'تعيين محفظة' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'حذف' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'فتح المحفظة' })).not.toBeInTheDocument();
  });

  it('the designate window keeps its button enabled; pressing it without a unit shows the problem under the unit field, then it designates the chosen unit', async () => {
    const posted: unknown[] = [];
    server.use(
      http.get('*/api/portfolios/unit-choices', () => HttpResponse.json([{ id: 'n7', nameAr: 'إدارة الابتكار', nameEn: 'Innovation', pathAr: 'قطاع › إدارة الابتكار', pathEn: 'Sector › Innovation' }])),
      http.post('*/api/portfolios', async ({ request }) => { posted.push(await request.json()); return HttpResponse.json(portfolio({ id: 'p2' }), { status: 201 }); }),
    );
    openPage([CorePermission.PortfoliosView, CorePermission.PortfoliosDesignate]);
    fireEvent.click(await screen.findByRole('button', { name: 'تعيين محفظة' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'تعيين' })).toBeEnabled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'تعيين' }));
    expect(await within(dialog).findByText('اختر قيمة.')).toBeInTheDocument();
    expect(posted).toHaveLength(0);
    await chooseOption(within(dialog).getByLabelText(/^الوحدة/), 'n7');
    fireEvent.click(within(dialog).getByRole('button', { name: 'تعيين' }));
    await waitFor(() => expect(posted).toEqual([{ orgNodeId: 'n7' }]));
  });

  it('ends a designation after the confirmation', async () => {
    const { sent } = openPage([CorePermission.PortfoliosView, CorePermission.PortfoliosUndesignate]);
    await screen.findByText('محفظة التمكين');
    const buttons = await screen.findAllByRole('button', { name: 'حذف' });
    fireEvent.click(buttons[buttons.length - 1] as HTMLElement);
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'حذف' }));
    await waitFor(() => expect(sent.some((s) => s.method === 'DELETE' && s.url.endsWith('/api/portfolios/p1'))).toBe(true));
  });

  it('shows cards by default with the numbers, the health bar and the extra managers', async () => {
    window.localStorage.clear();
    openPage([CorePermission.PortfoliosView, CorePermission.PortfoliosStats, CorePermission.PortfoliosDetails], null);
    const link = await screen.findByRole('link', { name: 'محفظة التمكين' });
    const card = link.closest('li') as HTMLElement;
    expect(within(card).getByText('محفظة')).toBeInTheDocument();
    expect(within(card).getByText(/40%.*مقابل.*50%/)).toBeInTheDocument();
    expect(within(card).getByText('1,000')).toBeInTheDocument();
    expect(within(card).getByRole('img', { name: 'حالة المشاريع: في المسار: 1, في خطر: 1, خارج المسار: 1' })).toBeInTheDocument();
    expect(within(card).getByText('مديرون إضافيون: نور حسن')).toBeInTheDocument();
  });

  it('explains where a portfolio comes from, under the list', async () => {
    openPage();
    expect(await screen.findByText(/الخانة «هذه محفظة» تُضاف لوحدة في صفحة الهيكل التنظيمي/)).toBeInTheDocument();
  });
});
