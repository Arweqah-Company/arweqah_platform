import type { FeatureModule } from '@/core/feature';
import { addTranslations } from '@/core/i18n';
import { auditFeature } from '@/features/audit';
import { emailLogFeature } from '@/features/email-log';
import { agentChatFeature } from '@/features/agent-chat';
import { authFeature } from '@/features/auth';
import { careerProfileFeature } from '@/features/career-profile';
import { companiesFeature } from '@/features/companies';
import { integrationsFeature } from '@/features/integrations';
import { templatesFeature } from '@/features/templates';
import { docsFeature } from '@/features/docs';
import { employeesFeature } from '@/features/employees';
import { homeFeature } from '@/features/home';
import { myAccessFeature } from '@/features/my-access';
import { profileFeature } from '@/features/profile';
import { notificationsFeature } from '@/features/notifications';
import { listSettingsFeature } from '@/features/list-settings';
import { jobTitlesFeature } from '@/features/job-titles';
import { noticesFeature } from '@/features/notices';
import { clientsFeature } from '@/features/clients';
import { projectDocumentsFeature } from '@/features/project-documents';
import { stageListsFeature } from '@/features/stage-lists';
import { portfoliosFeature } from '@/features/portfolios';
import { ownerPortalFeature } from '@/features/owner-portal';
import { projectsFeature } from '@/features/projects';
import { projectRolesFeature } from '@/features/project-roles';
import { expenseItemsFeature } from '@/features/expense-items';
import { orgFeature } from '@/features/org';
import { performanceFeature } from '@/features/performance';
import { permissionsFeature } from '@/features/permissions';
import { pageVisibilityFeature } from '@/features/page-visibility';
import { exceptionsFeature } from '@/features/exceptions';
import { rolesFeature } from '@/features/roles';
import { securityFeature } from '@/features/security';
import { tasksFeature } from '@/features/tasks';
import { ticketsFeature } from '@/features/tickets';
import { tourFeature } from '@/features/tour';

/** Composition root: the list of features this app is built from (order = sidebar order). */
export const FEATURES: FeatureModule[] = [
  authFeature,
  homeFeature,
  employeesFeature,
  orgFeature,
  jobTitlesFeature,
  careerProfileFeature,
  performanceFeature,
  companiesFeature,
  tasksFeature,
  ticketsFeature,
  noticesFeature,
  clientsFeature,
  projectDocumentsFeature,
  stageListsFeature,
  portfoliosFeature,
  projectsFeature,
  ownerPortalFeature,
  projectRolesFeature,
  expenseItemsFeature,
  rolesFeature,
  exceptionsFeature,
  permissionsFeature,
  pageVisibilityFeature,
  listSettingsFeature,
  auditFeature,
  emailLogFeature,
  integrationsFeature,
  templatesFeature,
  notificationsFeature,
  profileFeature,
  docsFeature,
  myAccessFeature,
  securityFeature,
  agentChatFeature,
  tourFeature,
];

for (const feature of FEATURES) if (feature.i18n) addTranslations(feature.id, feature.i18n);
