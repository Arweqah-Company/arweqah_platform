import { CorePermission, type PermissionDefinition } from '@arweqah-platform/shared';

const def = (key: string, labelAr: string, labelEn: string): PermissionDefinition => ({ key, module: 'projects', labelAr, labelEn, scopes: ['all'] });

/** One key for the page and one for every button (standing rule 5). The roles are shared by every project, so the only scope is `all`. */
export const PROJECT_ROLE_PERMISSIONS: PermissionDefinition[] = [
  def(CorePermission.ProjectRolesView, 'عرض صفحة أدوار المشاريع', 'View the project roles page'),
  def(CorePermission.ProjectRolesCreate, 'إضافة دور مشروع', 'Add a project role'),
  def(CorePermission.ProjectRolesRename, 'تغيير اسم دور مشروع', 'Rename a project role'),
  def(CorePermission.ProjectRolesDelete, 'حذف دور مشروع', 'Delete a project role'),
  def(CorePermission.ProjectRolesSetKeys, 'تحديد مفاتيح دور مشروع', 'Set the keys of a project role'),
];
