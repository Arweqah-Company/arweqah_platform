import { CorePermission, type PermissionDefinition } from '@arweqah-platform/shared';

const def = (key: string, labelAr: string, labelEn: string): PermissionDefinition => ({ key, module: 'projects', labelAr, labelEn, scopes: ['all'] });

/** One key for the page and one for every button (standing rule 5). Clients are shared by every project, so the only scope is `all`. */
export const CLIENT_PERMISSIONS: PermissionDefinition[] = [
  def(CorePermission.ClientsView, 'عرض صفحة العملاء وتفاصيل العميل', 'View the clients page and a client\'s details'),
  def(CorePermission.ClientsCreate, 'إضافة عميل', 'Add a client'),
  def(CorePermission.ClientsUpdate, 'تعديل عميل', 'Edit a client'),
  def(CorePermission.ClientsDelete, 'حذف عميل', 'Delete a client'),
  def(CorePermission.ClientsExport, 'تصدير العملاء', 'Export clients'),
  def(CorePermission.ClientsImport, 'استيراد العملاء من ملف', 'Import clients from a file'),
];
