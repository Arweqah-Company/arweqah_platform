import { describe, expect, it } from 'vitest';
import type { RequestNoticeTarget } from '../../domain/types/project-request.types';
import { noticeDue } from './project-request-reminders.service';

const target = (dueAt: string, over: Partial<RequestNoticeTarget> = {}): RequestNoticeTarget => ({ id: 'r', projectId: 'p', seq: 1, title: 't', origin: 'team', type: 'info', step: 0, cancelled: false, dueAt: new Date(dueAt), createdBy: null, assigneeUserId: null, remindedAt: null, dueDayNotifiedAt: null, overdueNotifiedAt: null, ...over });

describe('which due-date notice a request is due for (FR-269)', () => {
  const today = '2026-12-05';
  it('the day before, the day itself, and after it, by the Riyadh day', () => {
    expect(noticeDue(target('2026-12-06T10:00:00+03:00'), today)).toEqual({ kind: 'tomorrow', mark: 'remindedAt' });
    expect(noticeDue(target('2026-12-05T23:30:00+03:00'), today)).toEqual({ kind: 'today', mark: 'dueDayNotifiedAt' });
    expect(noticeDue(target('2026-12-04T09:00:00+03:00'), today)).toEqual({ kind: 'overdue', mark: 'overdueNotifiedAt' });
    expect(noticeDue(target('2026-12-08T09:00:00+03:00'), today)).toBeNull();
  });
  it('a notice already sent is not sent again', () => {
    const sent = new Date();
    expect(noticeDue(target('2026-12-06T10:00:00+03:00', { remindedAt: sent }), today)).toBeNull();
    expect(noticeDue(target('2026-12-05T10:00:00+03:00', { dueDayNotifiedAt: sent }), today)).toBeNull();
    expect(noticeDue(target('2026-12-04T10:00:00+03:00', { overdueNotifiedAt: sent }), today)).toBeNull();
  });
});
