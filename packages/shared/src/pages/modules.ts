import { z } from 'zod';
import { HIDEABLE_PAGES, type HideablePage } from './schemas';

/** Modules an administrator may switch off for everyone (FR-282). System administration is not here: it can never be switched off. */
export const SWITCHABLE_MODULES = ['people', 'career', 'performance', 'tasks', 'tickets', 'notices', 'projects'] as const;
export type SwitchableModule = (typeof SWITCHABLE_MODULES)[number];

/** The pages of each module (the groups of the sidebar). A page belongs to one module only. */
export const MODULE_PAGES: Record<SwitchableModule, readonly HideablePage[]> = {
  people: ['employees', 'directory', 'org', 'job-titles', 'companies'],
  career: ['career-profile', 'career-content', 'career-certificates', 'career-team', 'career-requests'],
  performance: ['performance-cycle', 'performance-team', 'performance-calibration'],
  tasks: ['tasks', 'tasks-team', 'tasks-matrix', 'task-tags', 'task-policies'],
  tickets: ['tickets', 'ticket-setup', 'ticket-figures'],
  notices: ['notices', 'notices-manage', 'notices-approvals', 'notices-channels'],
  projects: ['projects', 'clients', 'portfolios', 'project-documents', 'stage-lists', 'expense-items', 'project-roles', 'project-corrections'],
};

/** Pages that belong to no switchable module: system administration, kept always reachable. */
export const UNSWITCHABLE_PAGES: readonly HideablePage[] = HIDEABLE_PAGES.filter((page) => !SWITCHABLE_MODULES.some((m) => MODULE_PAGES[m].includes(page)));

/** The module a page belongs to, or null for system administration pages. */
export function moduleOfPage(page: HideablePage): SwitchableModule | null {
  return SWITCHABLE_MODULES.find((m) => MODULE_PAGES[m].includes(page)) ?? null;
}

export const moduleKeyParamSchema = z.strictObject({ key: z.enum(SWITCHABLE_MODULES) });

export const moduleSwitchSchema = z.strictObject({ enabled: z.boolean() });
export type ModuleSwitchInput = z.infer<typeof moduleSwitchSchema>;

export interface ModuleVisibilityDto {
  key: SwitchableModule;
  pages: HideablePage[];
  enabled: boolean;
}
