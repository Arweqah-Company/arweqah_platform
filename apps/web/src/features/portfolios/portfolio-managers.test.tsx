import { CorePermission, type PortfolioDetailsDto } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { toast } from 'sonner';
import { describe, expect, it, vi } from 'vitest';
import { me, server } from '../../../test/msw';
import { renderPage } from '../../../test/render';
import { chooseOption } from '../../../test/select';
import { PortfolioManagers } from './portfolio-managers';

vi.mock('sonner', () => ({ toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() } }));

const stats = { projects: 0, running: 0, avgProgress: 0, avgPlanned: 0, contractValue: 0, spent: 0, onTrack: 0, atRisk: 0, offTrack: 0 };
const portfolio: PortfolioDetailsDto = {
  id: 'p1', orgNodeId: 'n1', nameAr: 'محفظة التمكين', nameEn: 'Empowerment', pathAr: '', pathEn: '', stats, projects: [],
  managers: [{ userId: 'u2', employeeId: null, name: 'منى علي', role: 'operations', source: 'extra' }, { userId: null, employeeId: 'e1', name: 'سارة أحمد', role: 'manager', source: 'org' }],
};

function openCard() {
  const sent: { method: string; url: string }[] = [];
  const keys = [CorePermission.PortfoliosManagerAdd, CorePermission.PortfoliosManagerRemove];
  server.use(
    http.get('*/api/me', () => HttpResponse.json(me(keys.map((key) => ({ key, scope: 'all' as const }))))),
    http.get('*/api/portfolios/people', () => HttpResponse.json([{ id: 'u9', nameAr: 'خالد عمر', nameEn: 'Khaled Omar' }])),
    http.post('*/api/portfolios/p1/managers', ({ request }) => { sent.push({ method: 'POST', url: request.url }); return HttpResponse.json({}); }),
    http.delete('*/api/portfolios/p1/managers/:id', ({ request }) => { sent.push({ method: 'DELETE', url: request.url }); return new HttpResponse(null, { status: 204 }); }),
  );
  renderPage(<PortfolioManagers portfolio={portfolio} portfolioName="محفظة التمكين" />);
  return { sent };
}

describe('The managers card of a portfolio (FR-263)', () => {
  it('lists the unit heads first with their note, the extra manager with hers, and the note about extra managers', async () => {
    openCard();
    const items = await screen.findAllByRole('listitem');
    expect(within(items[0] as HTMLElement).getByText('سارة أحمد')).toBeInTheDocument();
    expect(within(items[0] as HTMLElement).getByText('يأتي من الهيكل التنظيمي')).toBeInTheDocument();
    expect(within(items[1] as HTMLElement).getByText('إضافي · مسماه في الهيكل لا يتغير')).toBeInTheDocument();
    expect(screen.getByText(/المدير الإضافي يأخذ صلاحيات مدير المحفظة/)).toBeInTheDocument();
  });

  it('asks before removing an extra manager, then removes and says so', async () => {
    const { sent } = openCard();
    fireEvent.click(await screen.findByRole('button', { name: 'إزالة منى علي' }));
    const dialog = await screen.findByRole('dialog');
    expect(sent).toHaveLength(0);
    fireEvent.click(within(dialog).getByRole('button', { name: 'إزالة' }));
    await waitFor(() => expect(sent.some((s) => s.method === 'DELETE' && s.url.endsWith('/managers/u2'))).toBe(true));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('أُزيل المدير الإضافي'));
  });

  it('the add window shows the person error on the field until a person is chosen, with the hints', async () => {
    const { sent } = openCard();
    fireEvent.click(await screen.findByRole('button', { name: 'إضافة مدير' }));
    const dialog = await screen.findByRole('dialog', { name: 'إضافة مدير إلى المحفظة' });
    expect(within(dialog).getByText('يبقى مسماه في الهيكل التنظيمي كما هو.')).toBeInTheDocument();
    expect(within(dialog).getByText('يأخذ صلاحيات هذا الدور كاملة على هذه المحفظة ومشاريعها.')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'إضافة' }));
    expect(await within(dialog).findByText('اختر الشخص')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'إضافة' })).toBeEnabled();
    expect(sent).toHaveLength(0);
    await chooseOption(within(dialog).getByLabelText(/^الشخص/), 'u9');
    await waitFor(() => expect(within(dialog).queryByText('اختر الشخص')).not.toBeInTheDocument());
    fireEvent.click(within(dialog).getByRole('button', { name: 'إضافة' }));
    await waitFor(() => expect(sent).toHaveLength(1));
  });
});
