import { riyadhToday } from '@arweqah-platform/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { me, server } from '../../../../test/msw';
import { renderPage } from '../../../../test/render';
import { HoursPage } from './hours-page';

const today = riyadhToday();
const sent: { method: string; path: string; body: unknown }[] = [];
const task = { id: 'k1', number: 'TSK-000001', title: 'تجهيز التقرير', link: null, status: 'in_progress', canOpen: true, canLogTime: true, addedOn: today, firstDay: today, days: { [today]: 90 } };

beforeEach(() => {
  sent.length = 0;
  me([{ key: 'tasks.log_time', scope: 'own' }, { key: 'tasks.hours_view', scope: 'own' }]);
  const record = async ({ request }: { request: Request }) => {
    sent.push({ method: request.method, path: new URL(request.url).pathname, body: await request.json() });
    return new HttpResponse(null, { status: 204 });
  };
  server.use(
    http.get('*/tasks/hours/calendar', () => HttpResponse.json({ today, tasks: [task] })),
    http.put('*/tasks/k1/time', record),
  );
});

describe('Working hours: week and calendar (FR-301)', () => {
  it('shows my week with the day total in the box, and replaces the day when I type another time', async () => {
    renderPage(<HoursPage />);
    const box = await screen.findByRole('textbox', { name: `ساعات «تجهيز التقرير» يوم ${today}` });
    expect(box).toHaveValue('1:30');
    fireEvent.change(box, { target: { value: '2' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    await waitFor(() => expect(sent).toContainEqual({ method: 'PUT', path: '/api/tasks/k1/time', body: { workedOn: today, minutes: 120 } }));
  });

  it('says what is wrong with a time it cannot read and sends nothing', async () => {
    renderPage(<HoursPage />);
    const box = await screen.findByRole('textbox', { name: `ساعات «تجهيز التقرير» يوم ${today}` });
    fireEvent.change(box, { target: { value: 'abc' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(sent).toHaveLength(0);
  });

  it('picks a day on the calendar and writes its hours with the add buttons', async () => {
    renderPage(<HoursPage />);
    fireEvent.click(await screen.findByRole('tab', { name: 'التقويم' }));
    fireEvent.click(await screen.findByRole('button', { name: `يوم ${today}، 1:30` }));
    fireEvent.click(await screen.findByRole('button', { name: 'أضف 0:30 إلى «تجهيز التقرير»' }));
    expect(screen.getByRole('textbox', { name: `ساعات «تجهيز التقرير» يوم ${today}` })).toHaveValue('2:00');
    fireEvent.click(screen.getByRole('button', { name: /تأكيد|تسجيل|حفظ|إضافة وقت/ }));
    await waitFor(() => expect(sent).toContainEqual({ method: 'PUT', path: '/api/tasks/k1/time', body: { workedOn: today, minutes: 120 } }));
  });
});
