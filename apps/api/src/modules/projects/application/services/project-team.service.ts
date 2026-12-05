import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ACCESS_CHANGED } from '../../../../core/access/application/access.events';
import { projectKeyOf, type AddMemberInput, type EditMemberInput, type ProjectTeamDto } from '@arweqah-platform/shared';
import { TransactionRunner } from '../../../../common/application/transaction-runner';
import { NotFoundError } from '../../../../common/domain/domain-error';
import type { TransactionContext } from '../../../../common/domain/transaction-context';
import { PeopleLookupService } from '../../../../core/access/application/people-lookup.service';
import { ProjectRolesService } from '../../../project-roles/application/services/project-roles.service';
import { ProjectMemberRepository } from '../../domain/contracts/project-member.repository';
import { ProjectRepository } from '../../domain/contracts/project.repository';
import { ProjectMemberExistsError, ProjectMemberPersonUnknownError, ProjectMemberRoleUnknownError } from '../../domain/errors/project.errors';
import { PROJECT_AUDIT, PROJECT_LOG } from '../messages/project.messages';
import { ProjectAccessService } from './project-access.service';
import { ProjectAuditService } from './project-audit.service';
import { ProjectActivityService } from './project-activity.service';

const KEY = { view: projectKeyOf('psettings', 'team'), add: projectKeyOf('psettings', 'team_add'), edit: projectKeyOf('psettings', 'team_edit'), remove: projectKeyOf('psettings', 'team_remove') };

/** The team of a project (settings → team and roles): who is on it and with which role. Every change is checked against the caller's role in this project and written to the project log. */
@Injectable()
export class ProjectTeamService {
  constructor(
    private readonly members: ProjectMemberRepository,
    private readonly projects: ProjectRepository,
    private readonly roles: ProjectRolesService,
    private readonly people: PeopleLookupService,
    private readonly access: ProjectAccessService,
    private readonly log: ProjectActivityService,
    private readonly tx: TransactionRunner,
    private readonly auditor: ProjectAuditService,
    private readonly events: EventEmitter2,
  ) {}

  async team(projectId: string, actorId: string): Promise<ProjectTeamDto> {
    await this.requireProject(projectId);
    await this.access.assertKey(actorId, projectId, KEY.view);
    const [rows, roles] = await Promise.all([this.members.list(projectId), this.roles.list()]);
    const names = await this.people.describe(rows.map((m) => m.userId));
    return {
      members: rows.map((m) => ({ id: m.id, userId: m.userId, nameAr: names.get(m.userId)?.nameAr ?? '', nameEn: names.get(m.userId)?.nameEn ?? '', roleId: m.roleId, roleName: roles.find((r) => r.id === m.roleId)?.name ?? '', startsOn: m.startsOn })),
      roles: roles.map((r) => ({ id: r.id, name: r.name })),
    };
  }

  async add(projectId: string, input: AddMemberInput, actorId: string): Promise<ProjectTeamDto> {
    await this.requireProject(projectId);
    await this.access.assertKey(actorId, projectId, KEY.add);
    const person = (await this.people.describe([input.userId])).get(input.userId);
    if (!person) throw new ProjectMemberPersonUnknownError();
    const role = await this.requireRole(input.roleId);
    if (await this.members.findByUser(projectId, input.userId)) throw new ProjectMemberExistsError();
    await this.tx.run(async (tx) => {
      await this.members.insert(projectId, input, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.memberAdded, params: { name: person.nameAr, role } }, tx);
    });
    this.events.emit(ACCESS_CHANGED, { userId: input.userId });
    this.auditor.emit(actorId, PROJECT_AUDIT.memberAdded, projectId, { userId: input.userId, roleId: input.roleId });
    return this.team(projectId, actorId);
  }

  async edit(projectId: string, memberId: string, input: EditMemberInput, actorId: string): Promise<ProjectTeamDto> {
    await this.requireProject(projectId);
    await this.access.assertKey(actorId, projectId, KEY.edit);
    const member = await this.requireMember(projectId, memberId);
    const role = await this.requireRole(input.roleId);
    const person = (await this.people.describe([member.userId])).get(member.userId);
    await this.tx.run(async (tx) => {
      await this.members.update(memberId, input, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.memberChanged, params: { name: person?.nameAr ?? '', role } }, tx);
    });
    this.auditor.emit(actorId, PROJECT_AUDIT.memberChanged, projectId, { userId: member.userId, roleId: input.roleId });
    return this.team(projectId, actorId);
  }

  async remove(projectId: string, memberId: string, actorId: string): Promise<void> {
    await this.requireProject(projectId);
    await this.access.assertKey(actorId, projectId, KEY.remove);
    const member = await this.requireMember(projectId, memberId);
    const person = (await this.people.describe([member.userId])).get(member.userId);
    await this.tx.run(async (tx) => {
      await this.members.remove(memberId, tx);
      await this.log.record({ projectId, actorUserId: actorId, action: PROJECT_LOG.memberRemoved, params: { name: person?.nameAr ?? '' } }, tx);
    });
    this.events.emit(ACCESS_CHANGED, { userId: member.userId });
    this.auditor.emit(actorId, PROJECT_AUDIT.memberRemoved, projectId, { userId: member.userId });
  }

  /** The manager of a project is on its team with the manager role (the first seeded one) from the day the project is made or the manager changes; an existing member is left as is. */
  async ensureManager(projectId: string, managerUserId: string | null, startsOn: string, tx: TransactionContext): Promise<void> {
    if (!managerUserId || (await this.members.findByUser(projectId, managerUserId))) return;
    const roleId = await this.roles.managerRoleId();
    if (roleId) await this.members.insert(projectId, { userId: managerUserId, roleId, startsOn }, tx);
    this.events.emit(ACCESS_CHANGED, { userId: managerUserId });
  }

  /** Takes a person off the team when the project's manager is replaced (no role check: the caller already changes the project). */
  async removeMember(projectId: string, userId: string, tx: TransactionContext): Promise<void> {
    const member = await this.members.findByUser(projectId, userId);
    if (!member) return;
    await this.members.remove(member.id, tx);
    this.events.emit(ACCESS_CHANGED, { userId });
  }

  private async requireProject(id: string): Promise<void> {
    if (!(await this.projects.find(id))) throw new NotFoundError('Project', id);
  }

  private async requireMember(projectId: string, memberId: string) {
    const found = await this.members.find(projectId, memberId);
    if (!found) throw new NotFoundError('ProjectMember', memberId);
    return found;
  }

  /** The role's name (for the log line); an unknown role is refused. */
  private async requireRole(roleId: string): Promise<string> {
    const role = (await this.roles.list()).find((r) => r.id === roleId);
    if (!role) throw new ProjectMemberRoleUnknownError();
    return role.name;
  }

}
