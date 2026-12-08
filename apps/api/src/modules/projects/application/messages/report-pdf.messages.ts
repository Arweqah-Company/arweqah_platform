export type ReportPdfLang = 'ar' | 'en';

const AR = {
  title: 'تقرير الحالة',
  period: 'الفترة',
  status: 'الحالة',
  statuses: { on_track: 'في المسار', at_risk: 'في خطر', off_track: 'خارج المسار' } as Record<string, string>,
  summary: 'ملخص الفترة',
  progress: 'الإنجاز',
  progressValue: (done: number, planned: number) => `المنجز ${done}% مقابل المخطط ${planned}%`,
  gap: 'أقل من المخطط',
  gapValue: (n: number) => `${n} نقطة`,
  deliverables: 'المخرجات',
  deliverablesValue: (total: number, done: number, active: number) => `${total} مخرجًا · ${done} معتمدة · ${active} قيد العمل`,
  late: 'المتأخرة',
  lateValue: (code: string, name: string, days: number) => `${code} ${name}: متأخر ${days} يومًا`,
  risks: 'أعلى المخاطر',
  noRisks: 'لا مخاطر مفتوحة لعرضها',
  comment: (section: string) => `تعليق: ${section}`,
  sections: { status: 'الحالة', progress: 'الإنجاز', deliverables: 'المخرجات', asks: 'المطلوب من الجهة', risks: 'أعلى المخاطر', payments: 'الدفعات', costs: 'التكاليف', changes: 'طلبات التغيير', lessons: 'الدروس المستفادة', upcoming: 'الفترة القادمة', closing_note: 'ملاحظة بعد تاريخ الإقفال', attachments: 'المرفقات' } as Record<string, string>,
  internalFooter: 'داخلي: لا يُرسل إلى الجهة المالكة',
  fileName: (number: number, version: 'internal' | 'owner') => `تقرير-الحالة-${number}${version === 'owner' ? '-الجهة' : ''}.pdf`,
  printFooter: (date: string) => `أُنشئ من شاشة المشروع بتاريخ ${date}`,
  printFileName: (title: string) => `${title}.pdf`,
};

const EN: typeof AR = {
  title: 'Status report',
  period: 'Period',
  status: 'Status',
  statuses: { on_track: 'On track', at_risk: 'At risk', off_track: 'Off track' },
  summary: 'Period summary',
  progress: 'Progress',
  progressValue: (done, planned) => `Achieved ${done}% against ${planned}% planned`,
  gap: 'Behind plan',
  gapValue: (n) => `${n} points`,
  deliverables: 'Deliverables',
  deliverablesValue: (total, done, active) => `${total} deliverables · ${done} approved · ${active} in progress`,
  late: 'Late',
  lateValue: (code, name, days) => `${code} ${name}: ${days} days late`,
  risks: 'Top risks',
  noRisks: 'No open risks to show',
  comment: (section) => `Comment: ${section}`,
  sections: { status: 'Status', progress: 'Progress', deliverables: 'Deliverables', asks: 'Required from the owner party', risks: 'Top risks', payments: 'Payments', costs: 'Costs', changes: 'Change requests', lessons: 'Lessons learned', upcoming: 'Next period', closing_note: 'Note after the cut-off date', attachments: 'Attachments' },
  internalFooter: 'Internal: not to be sent to the owner party',
  fileName: (number, version) => `status-report-${number}${version === 'owner' ? '-owner' : ''}.pdf`,
  printFooter: (date) => `Generated from the project screen on ${date}`,
  printFileName: (title) => `${title}.pdf`,
};

/** The words of a status report's PDF in the language asked for (Arabic is the default, the language of the clients' documents). */
export const reportPdfWords = (lang: ReportPdfLang) => (lang === 'en' ? EN : AR);
