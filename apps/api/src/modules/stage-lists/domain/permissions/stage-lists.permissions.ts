import { CorePermission, type PermissionDefinition } from '@arweqah-platform/shared';

const def = (key: string, labelAr: string, labelEn: string): PermissionDefinition => ({ key, module: 'projects', labelAr, labelEn, scopes: ['all'] });

/** One key for the page and one for every button (standing rule 5). The lists are shared by every project, so the only scope is `all`. */
export const STAGE_LIST_PERMISSIONS: PermissionDefinition[] = [
  def(CorePermission.StageListsView, 'عرض صفحة قوائم المراحل', 'View the stage lists page'),
  def(CorePermission.StageListsCreate, 'إضافة بند إلى قائمة مرحلة', 'Add an item to a stage list'),
  def(CorePermission.StageListsUpdate, 'تعديل بند في قائمة مرحلة', 'Edit a stage-list item'),
  def(CorePermission.StageListsDelete, 'حذف بند من قائمة مرحلة', 'Delete a stage-list item'),
  def(CorePermission.StageListsExport, 'تصدير قوائم المراحل', 'Export the stage lists'),
  def(CorePermission.StageListsImport, 'استيراد قوائم المراحل من ملف', 'Import the stage lists from a file'),
];
