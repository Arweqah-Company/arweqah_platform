import { CorePermission } from '@arweqah-platform/shared';
import { fireEvent, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { me, server } from '../../../../test/msw';
import { renderPage } from '../../../../test/render';
import { ProblemFixSettingsCard } from './problem-fix-settings-card';

const OFF = { enabled: false, mode: 'dry_run', maxRunsPerDay: 5, maxFiles: 15, maxLines: 400 };

function open(keys: string[], saved: unknown[] = []) {
  server.use(
    http.get('*/api/me', () => HttpResponse.json(me(keys.map((key) => ({ key, scope: 'all' as const }))))),
    http.get('*/api/problem-fix-settings', () => HttpResponse.json(OFF)),
    http.put('*/api/problem-fix-settings', async ({ request }) => { const body = await request.json(); saved.push(body); return HttpResponse.json(body); }),
  );
  renderPage(<ProblemFixSettingsCard />);
}

const EDIT = [CorePermission.TicketsReportSettingsView, CorePermission.TicketsFixSettingsEdit];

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
    await vi.waitFor(() => expect(saved).toEqual([{ enabled: true, mode: 'dev_only', maxRunsPerDay: 3, maxFiles: 15, maxLines: 400 }]));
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
    expect(screen.getByRole('radio', { name: /يدمج في dev وفي LIVE/ })).toBeDisabled();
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
});
