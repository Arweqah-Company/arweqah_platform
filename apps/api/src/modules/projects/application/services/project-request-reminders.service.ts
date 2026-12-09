import { Injectable } from '@nestjs/common';
import { addDays, projectRequestCode, riyadhToday } from '@arweqah-platform/shared';
import { NotificationsService } from '../../../../core/notifications/application/notifications.service';
import { ProjectRepository } from '../../domain/contracts/project.repository';
import { ProjectRequestRepository } from '../../domain/contracts/project-request.repository';
import { isClosed } from '../../domain/rules/request-flow';
import type { RequestNotices, RequestNoticeTarget } from '../../domain/types/project-request.types';
import { REQUEST_NOTICE } from '../messages/project.messages';

type Kind = keyof typeof REQUEST_NOTICE;

/** Which notice an open request is due for on `today` (Riyadh), and the mark that says it was sent: «tomorrow» the day before, «today» on the day, «overdue» after it. Each goes once per due date. */
export function noticeDue(r: RequestNoticeTarget, today: string): { kind: Kind; mark: keyof RequestNotices } | null {
  const day = riyadhToday(r.dueAt);
  if (day === addDays(today, 1) && !r.remindedAt) return { kind: 'tomorrow', mark: 'remindedAt' };
  if (day === today && !r.dueDayNotifiedAt) return { kind: 'today', mark: 'dueDayNotifiedAt' };
  if (day < today && !r.overdueNotifiedAt) return { kind: 'overdue', mark: 'overdueNotifiedAt' };
  return null;
}

/** The daily notices about the due date of an open request (in the app): the person who made it and the person in charge hear the day before and on the day; when it is overdue the project manager hears too. A closed or cancelled request is left alone. */
@Injectable()
export class ProjectRequestRemindersService {
  constructor(private readonly repo: ProjectRequestRepository, private readonly projects: ProjectRepository, private readonly notifications: NotificationsService) {}

  /** Sends what is due on the morning of `now` and returns how many notices went out. */
  async run(now: Date): Promise<number> {
    const today = riyadhToday(now);
    const candidates = await this.repo.dueForNotices(new Date(`${addDays(today, 1)}T23:59:59+03:00`));
    let sent = 0;
    for (const r of candidates) {
      const due = isClosed(r) ? null : noticeDue(r, today);
      if (!due) continue;
      await this.send(r, due.kind);
      await this.repo.markNotice(r.id, due.mark);
      sent += 1;
    }
    return sent;
  }

  private async send(r: RequestNoticeTarget, kind: Kind): Promise<void> {
    const manager = kind === 'overdue' ? (await this.projects.find(r.projectId))?.managerUserId : null;
    const userIds = [...new Set([r.createdBy, r.assigneeUserId, manager].filter((id): id is string => !!id))];
    const text = REQUEST_NOTICE[kind];
    const fill = (s: string) => s.replace('{code}', projectRequestCode(r.seq)).replace('{title}', r.title);
    await this.notifications.notify({ userIds, titleAr: text.titleAr, titleEn: text.titleEn, bodyAr: fill(text.bodyAr), bodyEn: fill(text.bodyEn), link: `/projects/${r.projectId}/requests` });
  }
}
