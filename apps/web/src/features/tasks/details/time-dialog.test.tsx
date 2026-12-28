import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { me, server } from '../../../../test/msw';
import { renderPage } from '../../../../test/render';
import { taskDetail } from '../../../../test/task-fixtures';
import { TimeDialog } from './time-dialog';

function open() {
  const sent: unknown[] = [];
  server.use(
    http.get('*/api/me', () => HttpResponse.json(me())),
    http.get('*/api/tasks/:id/time', () => HttpResponse.json([{ id: 'e1', minutes: 45, workedOn: '2026-11-20', editable: true }])),
    http.post('*/api/tasks/:id/time', async ({ request }) => {
      sent.push(await request.json());
      return HttpResponse.json(taskDetail());
    }),
  );
  renderPage(<TimeDialog taskId="t1" onClose={() => undefined} />);
  return { sent, save: screen.getByRole('button', { name: 'تسجيل' }), box: screen.getByLabelText(/الوقت الذي عملته/) };
}

describe('Time dialog: one box for the time (FR-300)', () => {
  it.each([['1.5', 90], ['1:30', 90], ['2', 120], ['٠:٤٥', 45]])('sends «%s» as %i minutes', async (text, minutes) => {
    const { sent, save, box } = open();
    expect(save).toBeDisabled();
    fireEvent.change(box, { target: { value: text } });
    fireEvent.click(save);
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toEqual(expect.objectContaining({ minutes }));
  });

  it('says what is wrong and keeps the save button off', async () => {
    const { save, box } = open();
    for (const [text, message] of [['25', /اليوم 24 ساعة فقط/], ['1:75', /اكتب الساعات/], ['0', /اكتب الوقت/]] as const) {
      fireEvent.change(box, { target: { value: text } });
      expect(await screen.findByText(message)).toBeInTheDocument();
      expect(save).toBeDisabled();
    }
  });

  it('a preset fills the box, and one of my entries opens for change', async () => {
    const { box } = open();
    fireEvent.click(screen.getByRole('button', { name: '0:30' }));
    expect(box).toHaveValue('0:30');
    fireEvent.click(await screen.findByRole('button', { name: 'تعديل تسجيل 2026-11-20' }));
    expect(box).toHaveValue('0:45');
  });
});
