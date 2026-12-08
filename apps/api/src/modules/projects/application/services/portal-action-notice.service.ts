import { Injectable } from '@nestjs/common';
import { projectRequestCode, type PortalAction } from '@arweqah-platform/shared';
import { NotificationsService } from '../../../../core/notifications/application/notifications.service';
import { ProjectRepository } from '../../domain/contracts/project.repository';
import { ProjectRequestRepository } from '../../domain/contracts/project-request.repository';

export interface PortalActionMessage {
  projectId: string;
  action: PortalAction;
  targetKind: 'request' | 'change' | 'decision' | 'chat';
  targetId: string;
  title: string;
  name: string;
  /** Team members to tell besides the project manager (the writer of the message that was answered). */
  alsoUserIds?: string[];
}

const TEXT: Record<PortalAction, { ar: string; en: string }> = {
  request_created: { ar: 'طلب جديد من الجهة المالكة', en: 'A new request from the owner party' },
  request_step: { ar: 'ردّت الجهة المالكة على طلب', en: 'The owner party answered a request' },
  request_rejected: { ar: 'طلبت الجهة المالكة تعديلًا على طلب', en: 'The owner party asked for changes on a request' },
  change_accepted: { ar: 'قبلت الجهة المالكة طلب تغيير', en: 'The owner party accepted a change request' },
  change_rejected: { ar: 'رفضت الجهة المالكة طلب تغيير', en: 'The owner party rejected a change request' },
  request_message: { ar: 'رسالة جديدة من الجهة المالكة في محادثة طلب', en: 'A new message from the owner party in a request conversation' },
  decision_accepted: { ar: 'قبلت الجهة المالكة قرارًا', en: 'The owner party accepted a decision' },
  decision_rejected: { ar: 'رفضت الجهة المالكة قرارًا', en: 'The owner party rejected a decision' },
  chat_reply: { ar: 'ردّت الجهة المالكة في محادثة المشروع', en: 'The owner party replied in the project conversation' },
  decision_commented: { ar: 'علّقت الجهة المالكة على قرار', en: 'The owner party commented on a decision' },
  change_commented: { ar: 'علّقت الجهة المالكة على طلب تغيير', en: 'The owner party commented on a change request' },
};

const TAB = { request: 'requests', change: 'payments', decision: 'records', chat: 'chat' } as const;

/** Tells the team what the owner party did, by the person's name: the project manager, and for a request also the person it is assigned to and its creator. */
@Injectable()
export class PortalActionNoticeService {
  constructor(
    private readonly projects: ProjectRepository,
    private readonly requests: ProjectRequestRepository,
    private readonly notifications: NotificationsService,
  ) {}

  async notify(m: PortalActionMessage): Promise<void> {
    const project = await this.projects.find(m.projectId);
    const request = m.targetKind === 'request' ? await this.requests.find(m.projectId, m.targetId) : null;
    const userIds = [...new Set([project?.managerUserId, request?.assigneeUserId, request?.createdBy, ...(m.alsoUserIds ?? [])].filter((id): id is string => !!id))];
    const code = request ? `${projectRequestCode(request.seq)} ` : '';
    const text = TEXT[m.action];
    await this.notifications.notify({ userIds, titleAr: text.ar, titleEn: text.en, bodyAr: `${m.name}: ${code}${m.title}`, bodyEn: `${m.name}: ${code}${m.title}`, link: `/projects/${m.projectId}/${TAB[m.targetKind]}` });
  }
}
