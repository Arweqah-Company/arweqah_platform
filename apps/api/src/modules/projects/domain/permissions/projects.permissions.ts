import { CorePermission, type PermissionDefinition } from '@arweqah-platform/shared';

const def = (key: string, labelAr: string, labelEn: string): PermissionDefinition => ({ key, module: 'projects', labelAr, labelEn, scopes: ['all'] });

/** One key for the page and one for every button (standing rule 5). */
export const PROJECT_PERMISSIONS: PermissionDefinition[] = [
  def(CorePermission.ProjectsView, 'عرض صفحة المشاريع', 'View the projects page'),
  def(CorePermission.ProjectsCreate, 'إضافة مشروع', 'Add a project'),
  def(CorePermission.ProjectsUpdate, 'تعديل مشروع', 'Edit a project'),
  def(CorePermission.ProjectsDelete, 'حذف مشروع', 'Delete a project'),
  def(CorePermission.ProjectsExport, 'تصدير المشاريع', 'Export projects'),
  def(CorePermission.ProjectsImport, 'استيراد المشاريع من ملف', 'Import projects from a file'),
  def(CorePermission.ProjectsOverviewView, 'عرض صفحة «نظرة عامة» في المشروع (اطلاع فقط)', 'View the Overview page of a project (read only)'),
  def(CorePermission.ProjectsFilesView, 'عرض صفحة «الملفات» في المشروع (اطلاع فقط)', 'View the Files page of a project (read only)'),
  def(CorePermission.ProjectsPlanView, 'عرض صفحة «الخطة» في المشروع (اطلاع فقط)', 'View the Plan page of a project (read only)'),
  def(CorePermission.ProjectsRequestsView, 'عرض صفحة «الطلبات» في المشروع', 'View the Requests page of a project'),
  def(CorePermission.ProjectsPaymentsView, 'عرض صفحة «الدفعات والعقد» في المشروع', 'View the Payments and contract page of a project'),
  def(CorePermission.ProjectsRecordsView, 'عرض صفحة «السجلات» في المشروع', 'View the Records page of a project'),
  def(CorePermission.ProjectsTasksView, 'عرض صفحة «المهام» في المشروع', 'View the Tasks page of a project'),
  def(CorePermission.ProjectsReportsView, 'عرض صفحة «التقارير» في المشروع', 'View the Reports page of a project'),
  def(CorePermission.ProjectsChatView, 'عرض صفحة «المحادثات» في المشروع', 'View the Conversations page of a project'),
  def(CorePermission.ProjectsTargetsView, 'عرض صفحة «المستهدفات» في المشروع', 'View the Targets page of a project'),
  def(CorePermission.ProjectsCostsView, 'عرض صفحة «التكاليف والصرف» في المشروع', 'View the Costs and spending page of a project'),
  def(CorePermission.ProjectsStakeholdersView, 'عرض صفحة «أصحاب المصلحة» في المشروع (اطلاع فقط)', 'View the Stakeholders page of a project (read only)'),
];
