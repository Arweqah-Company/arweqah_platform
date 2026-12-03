import { CorePermission, type PermissionDefinition } from '@arweqah-platform/shared';

const def = (key: string, labelAr: string, labelEn: string): PermissionDefinition => ({ key, module: 'projects', labelAr, labelEn, scopes: ['all'] });

/** One key for the page and one for every button (standing rule 5). */
export const PORTFOLIO_PERMISSIONS: PermissionDefinition[] = [
  def(CorePermission.PortfoliosView, 'عرض صفحة المحافظ', 'View the portfolios page'),
  def(CorePermission.PortfoliosDetails, 'فتح صفحة المحفظة وجدول مشاريعها', 'Open a portfolio page and its projects table'),
  def(CorePermission.PortfoliosStats, 'عرض أرقام المحفظة (الإنجاز والقيمة والمصروف)', 'See the numbers of a portfolio (progress, value, spending)'),
  def(CorePermission.PortfoliosDesignate, 'تعيين وحدة كمحفظة', 'Designate a unit as a portfolio'),
  def(CorePermission.PortfoliosUndesignate, 'إنهاء تعيين محفظة', 'End a unit\'s designation as a portfolio'),
  def(CorePermission.PortfoliosManagerAdd, 'إضافة مدير إلى محفظة', 'Add a manager to a portfolio'),
  def(CorePermission.PortfoliosManagerRemove, 'إزالة مدير من محفظة', 'Remove a manager from a portfolio'),
  def(CorePermission.PortfoliosExport, 'تصدير المحافظ', 'Export portfolios'),
];
