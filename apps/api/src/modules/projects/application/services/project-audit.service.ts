import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AUDIT_EVENT, type AuditEvent } from '../../../../core/audit/application/audit.events';

/** Writes the audit event of an action on a project (one place for every service of the module). */
@Injectable()
export class ProjectAuditService {
  constructor(private readonly events: EventEmitter2) {}

  emit(actorId: string, action: string, projectId: string, changes: Record<string, unknown>): void {
    const event: AuditEvent = { actorId, action, entityType: 'project', entityId: projectId, changes };
    this.events.emit(AUDIT_EVENT, event);
  }
}
