import type { StageLinkKind } from '@arweqah-platform/shared';

/** The default lists of the five stages (example items of the owner's description): 21 items; `ref` is a document type code or a condition key. */
export const STAGE_LIST_SEED: { stage: number; name: string; linkKind: StageLinkKind; linkRef: string | null }[] = [
  { stage: 0, name: 'ميثاق المشروع مرفوع', linkKind: 'document', linkRef: '0.1' },
  { stage: 0, name: 'العقد ونطاق العمل مرفوع', linkKind: 'document', linkRef: '1.1' },
  { stage: 0, name: 'بيانات العقد مُدخلة', linkKind: 'condition', linkRef: 'contract' },
  { stage: 0, name: 'فريق المشروع مُعيَّن', linkKind: 'condition', linkRef: 'team' },
  { stage: 0, name: 'طلب مركز التكلفة من المحاسبة', linkKind: 'none', linkRef: null },
  { stage: 1, name: 'خطة إدارة المشروع مرفوعة', linkKind: 'document', linkRef: '0.2' },
  { stage: 1, name: 'الخطة الزمنية فيها مخرج واحد على الأقل', linkKind: 'condition', linkRef: 'plan' },
  { stage: 1, name: 'ميزانية المخرجات مُدخلة', linkKind: 'condition', linkRef: 'budget' },
  { stage: 1, name: 'خطة الدفعات مُدخلة', linkKind: 'condition', linkRef: 'pays' },
  { stage: 1, name: 'اعتماد خط الأساس من ضبط المشاريع', linkKind: 'none', linkRef: null },
  { stage: 2, name: 'صدور أول تقرير حالة', linkKind: 'condition', linkRef: 'report' },
  { stage: 2, name: 'تحديث الإنجاز أسبوعيًا', linkKind: 'none', linkRef: null },
  { stage: 2, name: 'اعتماد المخرجات من الجهة المالكة', linkKind: 'none', linkRef: null },
  { stage: 3, name: 'اكتمال مجلدات الملفات الإلزامية', linkKind: 'condition', linkRef: 'folders' },
  { stage: 3, name: 'الدروس المستفادة مرفوعة', linkKind: 'document', linkRef: '10.4' },
  { stage: 3, name: 'أرشفة وثائق المشروع', linkKind: 'document', linkRef: '10.6' },
  { stage: 4, name: 'خطاب القبول النهائي مرفوع', linkKind: 'document', linkRef: '10.2' },
  { stage: 4, name: 'تسوية كل بنود التكاليف', linkKind: 'condition', linkRef: 'costs' },
  { stage: 4, name: 'تحصيل كل الدفعات', linkKind: 'none', linkRef: null },
  { stage: 4, name: 'إغلاق العقود والالتزامات', linkKind: 'document', linkRef: '10.5' },
  { stage: 4, name: 'التقرير الختامي مرفوع', linkKind: 'document', linkRef: '10.3' },
];
