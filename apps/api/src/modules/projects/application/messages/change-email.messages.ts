/** The words of the change-request e-mail and its PDF (Arabic, the language of the clients' documents). `{{…}}` are the variables a person can use in the subject and the message. */
export const CHANGE_EMAIL_VARIABLES = ['{{رقم_الطلب}}', '{{اسم_المشروع}}', '{{عنوان_الطلب}}', '{{أثر_القيمة}}', '{{أثر_المدة}}', '{{حالة_الطلب}}', '{{رابط_الجهة}}'] as const;

export const CHANGE_EMAIL_DEFAULT = {
  subject: 'طلب تغيير {{رقم_الطلب}} على مشروع {{اسم_المشروع}}',
  body: 'السلام عليكم ورحمة الله وبركاته،\n\nنرفق لكم طلب التغيير {{رقم_الطلب}} على مشروع {{اسم_المشروع}}: {{عنوان_الطلب}}.\nأثر القيمة: {{أثر_القيمة}}\nأثر المدة: {{أثر_المدة}}\n\nمع خالص التحية',
} as const;

/** Added to the default message while the project's owner link works: the client opens the request there and answers it. */
export const CHANGE_EMAIL_LINK_LINE = '\n\nللاطلاع على الطلب والرد عليه (قبول أو رفض أو تعليق): {{رابط_الجهة}}';

export const CHANGE_STATUS_WORDS: Record<string, string> = { draft: 'مسودة', sent: 'مرسل للاعتماد', approved: 'معتمد', rejected: 'مرفوض' };

export const CHANGE_PDF_WORDS = {
  title: 'طلب تغيير',
  titleField: 'عنوان الطلب',
  requestedOn: 'تاريخ الطلب',
  status: 'الحالة',
  valueImpact: 'أثر القيمة (ريال، قبل الضريبة)',
  durationImpact: 'أثر المدة (يوم)',
  assessment: 'تقييم الأثر',
  description: 'الوصف',
  deliverables: 'المخرجات المتأثرة',
  footer: 'أُنشئ من منصة أروقة',
  project: 'مشروع',
} as const;
