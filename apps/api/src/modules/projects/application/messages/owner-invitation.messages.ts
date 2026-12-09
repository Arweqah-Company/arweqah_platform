/** The invitation e-mail the project manager starts from (Arabic, the language of the clients' documents); `{{…}}` are filled for every recipient. */
export const OWNER_INVITATION_DEFAULT = {
  subject: 'دعوة لمتابعة مشروع {{اسم_المشروع}}',
  body: 'السلام عليكم ورحمة الله وبركاته،\n\nأ/ {{الاسم}}،\n\nيسعدنا دعوتكم لمتابعة مشروع {{اسم_المشروع}} عبر الرابط التالي:\n{{الرابط}}\n\nالدخول بالبريد: {{البريد}}\nكلمة السر: {{كلمة_السر}}\n\nمع خالص التحية',
} as const;

/** The second message when the password travels apart from the link. */
export const OWNER_INVITATION_PASSWORD_MESSAGE = {
  subject: 'كلمة السر لمتابعة مشروع {{اسم_المشروع}}',
  body: 'أ/ {{الاسم}}،\n\nكلمة السر الخاصة بكم لمتابعة مشروع {{اسم_المشروع}}: {{كلمة_السر}}\n\nأُرسل الرابط في رسالة منفصلة.',
} as const;
