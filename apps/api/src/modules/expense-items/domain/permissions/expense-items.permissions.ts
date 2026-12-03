import { CorePermission, type PermissionDefinition } from '@arweqah-platform/shared';

const def = (key: string, labelAr: string, labelEn: string): PermissionDefinition => ({ key, module: 'projects', labelAr, labelEn, scopes: ['all'] });

/** One key for the page and one for every button (standing rule 5). The catalog is one for every project, so the only scope is `all`. */
export const EXPENSE_ITEM_PERMISSIONS: PermissionDefinition[] = [
  def(CorePermission.ExpenseItemsView, 'عرض صفحة بنود المصروفات', 'View the expense items page'),
  def(CorePermission.ExpenseItemsCreate, 'إضافة طابع أو مجموعة أو بند مصروفات', 'Add an expense stamp, group or item'),
  def(CorePermission.ExpenseItemsUpdate, 'تعديل اسم عقدة في بنود المصروفات', 'Rename an expense node'),
  def(CorePermission.ExpenseItemsDelete, 'حذف عقدة من بنود المصروفات', 'Delete an expense node'),
  def(CorePermission.ExpenseItemsStats, 'إحصاءات البند (البطاقات والنافذة)', 'Expense item statistics (the cards and the window)'),
  def(CorePermission.ExpenseItemsExport, 'تصدير بنود المصروفات', 'Export the expense items'),
  def(CorePermission.ExpenseItemsImport, 'استيراد بنود المصروفات من ملف', 'Import the expense items from a file'),
];
