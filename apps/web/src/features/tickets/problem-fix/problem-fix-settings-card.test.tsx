import { CorePermission } from '@arweqah-platform/shared';
import { fireEvent, screen } from '@testing-library/react';
import { http, HttpResponse, type RequestHandler } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { me, server } from '../../../../test/msw';
import { renderPage } from '../../../../test/render';
import { ProblemFixSettingsCard } from './problem-fix-settings-card';

const OFF = { enabled: false, mode: 'dry_run', maxRunsPerDay: 5, maxFiles: 15, maxLines: 400, ticketTypeIds: [] as string[] };
const TYPES = [
  { id: '11111111-1111-4111-8111-111111111111', nameAr: 'مشاكل المنصة', nameEn: 'Platform problems', deskNameAr: 'تقنية المعلومات', deskNameEn: 'IT', isActive: true },
  { id: '22222222-2222-4222-8222-222222222222', nameAr: 'طلب صلاحية', nameEn: 'Access request', deskNameAr: 'تقنية المعلومات', deskNameEn: 'IT', isActive: true },
];

/** `overrides` are installed after the defaults: MSW puts the latest handler first, so they win. */
function open(keys: string[], saved: unknown[] = [], current = OFF, overrides: RequestHandler[] = []) {
  server.use(
    http.get('*/api/me', () => HttpResponse.json(me(keys.map((key) => ({ key, scope: 'all' as const }))))),
    http.get('*/api/problem-fix-settings', () => HttpResponse.json(current)),
    http.get('*/api/problem-fix-settings/ticket-types', () => HttpResponse.json(TYPES)),
    http.put('*/api/problem-fix-settings', async ({ request }) => { const body = await request.json(); saved.push(body); return HttpResponse.json(body); }),
  );
  server.use(...overrides);
  renderPage(<ProblemFixSettingsCard />);
}

const EDIT = [CorePermission.TicketsReportSettingsView, CorePermission.TicketsFixSettingsEdit, CorePermission.TicketsFixLive];
const EDIT_NO_LIVE = [CorePermission.TicketsReportSettingsView, CorePermission.TicketsFixSettingsEdit];

describe('The automatic fix settings (FR-240)', () => {
  it('starts in the trial mode, switched off, and saves every choice', async () => {
    const saved: unknown[] = [];
    open(EDIT, saved);
    await screen.findByRole('button', { name: 'حفظ إعدادات الحل التلقائي' });
    expect(screen.getByRole('radio', { name: /تجريبي: يفتح طلب الدمج فقط/ })).toBeChecked();
    fireEvent.click(screen.getByRole('checkbox', { name: /تشغيل الحل التلقائي/ }));
    fireEvent.click(screen.getByRole('radio', { name: /يدمج في dev \(بيئة التجربة\)/ }));
    fireEvent.change(screen.getByLabelText('أقصى عدد تشغيلات في اليوم'), { target: { value: '3' } });
    fireEvent.click(await screen.findByRole('button', { name: 'حفظ إعدادات الحل التلقائي' }));
    await vi.waitFor(() => expect(saved).toEqual([{ enabled: true, mode: 'dev_only', maxRunsPerDay: 3, maxFiles: 15, maxLines: 400, ticketTypeIds: [] }]));
  });

  it('warns that merging into live works only where the server allows it', async () => {
    open(EDIT);
    await screen.findByRole('button', { name: 'حفظ إعدادات الحل التلقائي' });
    fireEvent.click(screen.getByRole('radio', { name: /يدمج في dev وفي LIVE/ }));
    expect(screen.getByText(/الدمج في الإنتاج يعمل فقط على الخادم الذي يسمح به/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /تجريبي/ }));
    expect(screen.queryByText(/الدمج في الإنتاج يعمل فقط/)).not.toBeInTheDocument();
  });

  it.each([
    ['أقصى عدد تشغيلات في اليوم', '51', 'أدخل رقمًا صحيحًا بين 1 و50.'],
    ['أقصى عدد ملفات يغيّرها الإصلاح', '0', 'أدخل رقمًا صحيحًا بين 1 و50.'],
    ['أقصى عدد أسطر يغيّرها الإصلاح', '5000', 'أدخل رقمًا صحيحًا بين 20 و2000.'],
  ])('refuses «%s» = %s while the person types, and keeps save off', async (label, value, message) => {
    open(EDIT);
    await screen.findByRole('button', { name: 'حفظ إعدادات الحل التلقائي' });
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'حفظ إعدادات الحل التلقائي' })).toBeDisabled();
  });

  it('shows the settings to someone who may only look, with no way to change them', async () => {
    open([CorePermission.TicketsReportSettingsView]);
    expect(await screen.findByRole('checkbox', { name: /تشغيل الحل التلقائي/ })).toBeDisabled();
    expect(screen.getByRole('radio', { name: /يدمج في dev \(بيئة التجربة\)/ })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'حفظ إعدادات الحل التلقائي' })).not.toBeInTheDocument();
  });

  it('shows the failure to load instead of «loading» for ever', async () => {
    server.use(
      http.get('*/api/me', () => HttpResponse.json(me([]))),
      http.get('*/api/problem-fix-settings', () => HttpResponse.json({ statusCode: 500, code: 'INTERNAL', message: 'x' }, { status: 500 })),
    );
    renderPage(<ProblemFixSettingsCard />);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('picks the ticket types the button shows on (FR-248), says so when none is picked, and saves the pick', async () => {
    const saved: unknown[] = [];
    open(EDIT, saved);
    await screen.findByRole('button', { name: 'حفظ إعدادات الحل التلقائي' });
    expect(screen.getByText('لم يُختر أي نوع: لن يظهر الزر على أي تذكرة.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('combobox', { name: 'أنواع التذاكر التي يظهر عليها الزر' }));
    fireEvent.click(await screen.findByRole('option', { name: /طلب صلاحية/ }));
    expect(await screen.findByText('طلب صلاحية', { selector: 'p' })).toBeInTheDocument();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'حفظ إعدادات الحل التلقائي' }));
    await vi.waitFor(() => expect(saved).toEqual([expect.objectContaining({ ticketTypeIds: [TYPES[1]?.id] })]));
  });

  it('shows the picked types, and locks the field without the key to change them', async () => {
    open([CorePermission.TicketsReportSettingsView], [], { ...OFF, ticketTypeIds: [TYPES[0]!.id] });
    expect(await screen.findByText('مشاكل المنصة', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'أنواع التذاكر التي يظهر عليها الزر' })).toBeDisabled();
  });

});

describe('The automatic fix settings: the live key and the ticket types loading (FR-248, FR-249)', () => {
  it('does not offer «dev and live» to someone without tickets.fix_live (FR-249), but shows it when it is already the saved mode', async () => {
    open(EDIT_NO_LIVE);
    await screen.findByRole('button', { name: 'حفظ إعدادات الحل التلقائي' });
    expect(screen.queryByRole('radio', { name: /يدمج في dev وفي LIVE/ })).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /تجريبي/ })).toBeInTheDocument();
  });

  it('keeps «dev and live» visible but locked when it is the saved mode and the person lacks the key', async () => {
    open(EDIT_NO_LIVE, [], { ...OFF, mode: 'dev_and_live' });
    await screen.findByRole('button', { name: 'حفظ إعدادات الحل التلقائي' });
    expect(screen.getByRole('radio', { name: /يدمج في dev وفي LIVE/ })).toBeDisabled();
  });

  it('says the ticket types are loading before it claims none is picked, for as long as they are loading', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    open(EDIT, [], { ...OFF, ticketTypeIds: [TYPES[0]?.id as string] }, [http.get('*/api/problem-fix-settings/ticket-types', async () => { await gate; return HttpResponse.json(TYPES); })]);
    await screen.findByRole('button', { name: 'حفظ إعدادات الحل التلقائي' });
    expect(screen.getByText('جارٍ تحميل أنواع التذاكر…')).toBeInTheDocument(); // the request is held: this is not the instant default
    expect(screen.queryByText(/لم يُختر أي نوع/)).not.toBeInTheDocument();
    release();
    expect(await screen.findByText('مشاكل المنصة')).toBeInTheDocument();
    expect(screen.queryByText('جارٍ تحميل أنواع التذاكر…')).not.toBeInTheDocument();
  });

  it('offers a retry when the ticket types fail to load, and keeps what was picked', async () => {
    let calls = 0;
    open(EDIT, [], { ...OFF, ticketTypeIds: [TYPES[0]?.id as string] });
    server.use(http.get('*/api/problem-fix-settings/ticket-types', () => { calls += 1; return calls === 1 ? HttpResponse.json({ message: 'x' }, { status: 500 }) : HttpResponse.json(TYPES); }));
    fireEvent.click(await screen.findByRole('button', { name: 'إعادة المحاولة' }));
    expect(await screen.findByText('مشاكل المنصة')).toBeInTheDocument();
    expect(calls).toBeGreaterThanOrEqual(2);
  });
});
