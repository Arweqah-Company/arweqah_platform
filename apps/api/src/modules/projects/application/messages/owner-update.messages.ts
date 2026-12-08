import type { OwnerUpdateKind } from '@arweqah-platform/shared';

const WHAT: Record<OwnerUpdateKind, { ar: string; en: string }> = {
  created: { ar: 'طلب جديد من الفريق', en: 'A new request from the team' },
  shared: { ar: 'شاركنا معكم طلبًا', en: 'A request was shared with you' },
  advanced: { ar: 'انتقل الطلب إلى خطوة جديدة', en: 'The request moved to a new step' },
  cancelled: { ar: 'أُلغي الطلب', en: 'The request was cancelled' },
  attached: { ar: 'أُرفق ملف بالطلب', en: 'A file was attached to the request' },
  due_changed: { ar: 'تغيّر موعد استحقاق الطلب', en: 'The request due date changed' },
  recorded: { ar: 'سجّل فريق المشروع ردّكم على الطلب نيابةً عنكم (إن كان غير ما قلتم فاكتبوا لنا في محادثة الطلب)', en: 'The project team recorded your reply to the request on your behalf (if that is not what you said, write to us in the request conversation)' },
  message: { ar: 'رسالة جديدة من الفريق في محادثة الطلب', en: 'A new message from the team in the request conversation' },
};

/** The update e-mail to the owner party: Arabic first, English under it, what happened and where to open it. The conversation itself is never in the e-mail. */
export function OWNER_UPDATE_TEXT(project: string, request: string, kind: OwnerUpdateKind, url: string): { subject: string; body: string } {
  const what = WHAT[kind];
  return {
    subject: `${project}: ${what.ar} / ${what.en}`,
    body: `${what.ar}\n${request}\nالمشروع: ${project}\nافتحوا البوابة لمتابعة الطلب والرد عليه:\n${url}\n\n${what.en}\n${request}\nProject: ${project}\nOpen the portal to follow the request and answer it:\n${url}\n`,
  };
}
