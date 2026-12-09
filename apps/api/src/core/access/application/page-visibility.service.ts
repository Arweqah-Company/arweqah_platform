import { Injectable } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { CorePermission, HIDEABLE_PAGES, MODULE_PAGES, SWITCHABLE_MODULES, type HideablePage, type ModuleSwitchInput, type ModuleVisibilityDto, type PageVisibilityDto, type RoleOriginDto, type RolePagesInput, type SwitchableModule } from '@arweqah-platform/shared';
import { NotFoundError } from '../../../common/domain/domain-error';
import { AUDIT_EVENT, type AuditEvent } from '../../audit/application/audit.events';
import type { AccessContext } from '../domain/access-context';
import { RoleRepository } from '../domain/access.repository';
import { RolePagesLockedError } from '../domain/errors';
import { PageVisibilityRepository } from '../domain/page-visibility.repository';
import type { Role } from '../domain/role.entity';
import { ACCESS_CHANGED } from './access.events';

const CACHE_TTL_MS = 30_000;
const isPage = (key: string): key is HideablePage => (HIDEABLE_PAGES as readonly string[]).includes(key);
const isModule = (key: string): key is SwitchableModule => (SWITCHABLE_MODULES as readonly string[]).includes(key);
const isLocked = (role: Role): boolean => role.permissions.some((p) => p.key === CorePermission.PagesManage);

/** Many job title roles share a name, so a picker shows where a title role belongs: «Accountant (Unit · Company)». */
function withOrigin(name: string, origin: RoleOriginDto | null, language: 'ar' | 'en'): string {
  if (!origin) return name;
  const unit = language === 'ar' ? origin.unitNameAr : origin.unitNameEn;
  const company = language === 'ar' ? origin.companyNameAr : origin.companyNameEn;
  return `${name} (${unit ? `${unit} · ` : ''}${company})`;
}

/** Which pages are hidden from which roles, and what that means for one person (hidden only when every one of their roles hides it). */
@Injectable()
export class PageVisibilityService {
  private readonly cache = new Map<string, { pages: HideablePage[]; expiresAt: number }>();

  constructor(
    private readonly rules: PageVisibilityRepository,
    private readonly roles: RoleRepository,
    private readonly events: EventEmitter2,
  ) {}

  /** Pages the person may not open: every page of a module switched off for everyone (also for a person who manages visibility, FR-282), plus the pages their roles hide. */
  async hiddenFor(ctx: AccessContext): Promise<HideablePage[]> {
    const hit = this.cache.get(ctx.userId);
    if (hit && hit.expiresAt > Date.now()) return hit.pages;
    const byRole = ctx.has(CorePermission.PagesManage) ? [] : (await this.rules.hiddenForUser(ctx.userId)).filter(isPage);
    const pages = [...new Set([...(await this.pagesOfDisabledModules()), ...byRole])];
    this.cache.set(ctx.userId, { pages, expiresAt: Date.now() + CACHE_TTL_MS });
    return pages;
  }

  private async pagesOfDisabledModules(): Promise<HideablePage[]> {
    return (await this.rules.disabledModules()).filter(isModule).flatMap((key) => [...MODULE_PAGES[key]]);
  }

  /** Switches one module on or off for everyone. */
  async setModule(key: SwitchableModule, input: ModuleSwitchInput, actorId: string): Promise<ModuleVisibilityDto> {
    await this.rules.setModuleEnabled(key, input.enabled, actorId);
    this.events.emit(ACCESS_CHANGED, {});
    const event: AuditEvent = { actorId, action: 'module.visibility_updated', entityType: 'module', entityId: key, changes: { enabled: input.enabled } };
    this.events.emit(AUDIT_EVENT, event);
    return { key, pages: [...MODULE_PAGES[key]], enabled: input.enabled };
  }

  async overview(): Promise<PageVisibilityDto> {
    const [roles, rules, disabled] = await Promise.all([this.roles.findAll(), this.rules.allRules(), this.rules.disabledModules()]);
    return {
      pages: [...HIDEABLE_PAGES],
      modules: SWITCHABLE_MODULES.map((key) => ({ key, pages: [...MODULE_PAGES[key]], enabled: !disabled.includes(key) })),
      roles: roles.map((r) => ({ id: r.id, nameAr: withOrigin(r.nameAr, r.origin, 'ar'), nameEn: withOrigin(r.nameEn, r.origin, 'en'), locked: isLocked(r), hiddenPages: (rules.get(r.id) ?? []).filter(isPage) })),
    };
  }

  async setForRole(roleId: string, input: RolePagesInput, actorId: string): Promise<PageVisibilityDto['roles'][number]> {
    const role = await this.roles.findById(roleId);
    if (!role) throw new NotFoundError('Role', roleId);
    if (isLocked(role) && input.hiddenPages.length > 0) throw new RolePagesLockedError();
    const hiddenPages = [...new Set(input.hiddenPages)];
    await this.rules.replaceForRole(roleId, hiddenPages);
    this.events.emit(ACCESS_CHANGED, {});
    this.audit(actorId, roleId, { hiddenPages });
    return { id: role.id, nameAr: role.nameAr, nameEn: role.nameEn, locked: isLocked(role), hiddenPages };
  }

  @OnEvent(ACCESS_CHANGED)
  invalidate(): void {
    this.cache.clear();
  }

  private audit(actorId: string, roleId: string, changes: Record<string, unknown>): void {
    const event: AuditEvent = { actorId, action: 'role.pages_updated', entityType: 'role', entityId: roleId, changes };
    this.events.emit(AUDIT_EVENT, event);
  }
}
