import { CorePermission, type PermissionDefinition } from '@arweqah-platform/shared';

const def = (key: string, labelAr: string, labelEn: string): PermissionDefinition => ({ key, module: 'projects', labelAr, labelEn, scopes: ['all'] });

/** One key for the page and one for every button (standing rule 5). The catalog is shared by every project, so the only scope is `all`. */
export const PROJECT_DOCUMENT_PERMISSIONS: PermissionDefinition[] = [
  def(CorePermission.ProjectDocumentsView, 'عرض صفحة المسندات', 'View the document types page'),
  def(CorePermission.ProjectDocumentsCreate, 'إضافة مسند', 'Add a document type'),
  def(CorePermission.ProjectDocumentsUpdate, 'تعديل مسند', 'Edit a document type'),
  def(CorePermission.ProjectDocumentsDelete, 'حذف مسند', 'Delete a document type'),
  def(CorePermission.ProjectDocumentsExport, 'تصدير المسندات', 'Export the document types'),
  def(CorePermission.ProjectDocumentsImport, 'استيراد المسندات من ملف', 'Import the document types from a file'),
];
