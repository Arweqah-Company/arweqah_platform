import { CorePermission, type PermissionDefinition } from '@arweqah-platform/shared';

const def = (key: string, labelAr: string, labelEn: string): PermissionDefinition => ({ key, module: 'projects', labelAr, labelEn, scopes: ['all'] });

/** One key for the page and one for every button (standing rule 5). */
export const PROJECT_PERMISSIONS: PermissionDefinition[] = [
  def(CorePermission.ProjectsView, 'عرض صفحة المشاريع', 'View the projects page'),
  def(CorePermission.ProjectsCreate, 'إضافة مشروع', 'Add a project'),
  def(CorePermission.ProjectsUpdate, 'تعديل مشروع', 'Edit a project'),
  def(CorePermission.ProjectsDelete, 'حذف مشروع', 'Delete a project'),
  def(CorePermission.ProjectsExport, 'تصدير المشاريع', 'Export projects'),
];
