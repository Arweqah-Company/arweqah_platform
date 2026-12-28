import { CorePermission, type PermissionDefinition } from '@arweqah-platform/shared';

const WIDE: PermissionDefinition['scopes'] = ['own', 'unit', 'subtree', 'company', 'all'];
const def = (key: string, labelAr: string, labelEn: string, scopes: PermissionDefinition['scopes'] = ['all']): PermissionDefinition => ({ key, module: 'tickets', labelAr, labelEn, scopes });

/**
 * A key for the page and one for every action. The key lets the button exist; the scope and the relation say for which tickets:
 *  - view: own = the tickets the person sent or handles; unit / unit and below / company / all = also those of the people in that scope;
 *  - reply (and with it asking to close and closing without execution): own = the tickets assigned to them or to their department
 *    as its manager; wider = every ticket of the departments inside that scope;
 *  - setup and figures: own = the units they lead and every unit below them; wider = the units inside that scope (all = every department).
 *  - reassign: the departments inside the scope, and the new assignee must sit inside it too; own = the assignee, to a colleague of the ticket's unit and below.
 * Confirming, declining and reopening belong to the sender of the ticket, so they have no scope.
 */
export const TICKET_PERMISSIONS: PermissionDefinition[] = [
  def(CorePermission.TicketsView, 'عرض صفحة التذاكر وتفاصيلها', 'View the tickets page and ticket details', WIDE),
  def(CorePermission.TicketsCreate, 'إرسال تذكرة جديدة', 'Send a new ticket'),
  def(CorePermission.TicketsReply, 'الرد على التذاكر ومعالجتها (طلب الإغلاق والإغلاق بلا تنفيذ)', 'Reply to and handle tickets (ask to close, close without executing)', WIDE),
  def(CorePermission.TicketsRequestClose, 'طلب إغلاق التذكرة', 'Ask to close a ticket'),
  def(CorePermission.TicketsConfirmClose, 'اعتماد إغلاق التذكرة (قبول)', 'Approve the closing of a ticket'),
  def(CorePermission.TicketsDeclineClose, 'رفض إغلاق التذكرة', 'Reject the closing of a ticket'),
  def(CorePermission.TicketsCloseWithoutExecution, 'إغلاق التذكرة بلا تنفيذ', 'Close a ticket without executing it'),
  def(CorePermission.TicketsReopen, 'إعادة فتح تذكرة مغلقة', 'Reopen a closed ticket'),
  def(CorePermission.TicketsDelete, 'حذف تذكرة (تُخفى عن الجميع ويبقى سجلها)', 'Delete a ticket (hidden from everyone, its record is kept); «own» = only the tickets the person sent', WIDE),
  def(CorePermission.TicketsExport, 'تصدير قائمة التذاكر (الظاهرة للشخص فقط)', 'Export the ticket list (only the tickets the person sees)'),
  def(CorePermission.TicketsReportProblem, 'الإبلاغ عن مشكلة في المنصة (لقطة شاشة وتذكرة)', 'Report a problem in the platform (a screenshot and a ticket)'),
  def(CorePermission.TicketsReportSettingsView, 'عرض إعدادات بلاغات المشاكل', 'View the problem report settings'),
  def(CorePermission.TicketsReportSettingsEdit, 'تعديل إعدادات بلاغات المشاكل', 'Edit the problem report settings'),
  def(CorePermission.TicketsFixWithClaude, 'حلّ بلاغ المشكلة بـ Claude (إصلاح ودمج ونشر تلقائي)', 'Solve a problem report with Claude (fix, merge and deploy automatically)'),
  def(CorePermission.TicketsFixWithClaudeView, 'عرض بطاقة الحل التلقائي وسجل محاولاته', 'View the automatic fix card and its history'),
  def(CorePermission.TicketsFixWithClaudeStop, 'إيقاف تشغيل الحل التلقائي', 'Stop an automatic fix run'),
  def(CorePermission.TicketsFixLive, 'تشغيل الحل التلقائي بوضع «تطوير وإنتاج» (دمج الإصلاح في main) — تُمنح لشخص بعينه فقط (المالك)، لا لدور ولا لمجموعة', 'Run the automatic fix in «dev and live» mode (merge the fix into main) — given to one named person only (the owner), never to a role or a group'),
  def(CorePermission.TicketsFixSettingsEdit, 'تعديل إعدادات الحل التلقائي للبلاغات', 'Edit the settings of the automatic problem fix'),
  def(CorePermission.TicketsReassign, 'إعادة إسناد التذكرة إلى موظف آخر؛ «ذاتي» = المسؤول عنها يحوّلها لزميل في وحدتها', 'Reassign a ticket to another employee; «own» = its assignee hands it to a colleague of its unit', WIDE),
  def(CorePermission.TicketsCreateTask, 'إنشاء مهمة من التذكرة؛ «ذاتي» = المسؤول عنها', 'Create a task from a ticket; «own» = its assignee', WIDE),
  def(CorePermission.TicketsChooseHandler, 'تحديد مسؤول التذكرة من مسؤولي نوعها', 'Choose who answers a ticket among the handlers of its type', ['unit', 'subtree', 'company', 'all']),
  def(CorePermission.TicketsCommentReply, 'الرد على رد داخل التذكرة', 'Answer a reply inside a ticket'),
  def(CorePermission.TicketsCommentMention, 'ذكر موظف بـ @ في ردّ على تذكرة', 'Mention a colleague with @ in a ticket reply'),
  def(CorePermission.TicketsReplyEdit, 'تعديل ردّي في التذكرة (خلال 15 دقيقة من إرساله)', 'Edit my own reply in a ticket (within 15 minutes of sending it)'),
  def(CorePermission.TicketsReplyDelete, 'حذف ردّي في التذكرة (ما دامت تقبل الردود)', 'Delete my own reply in a ticket (while it takes replies)'),
  def(CorePermission.TicketsRate, 'تقييم معالجة التذكرة بالنجوم عند تأكيد إغلاقها', 'Rate how a ticket was handled, in stars, when confirming its closing'),
  def(CorePermission.TicketsRatingView, 'رؤية تقييم التذكرة بالنجوم ومتوسط المسؤول عنها', 'See the stars of a ticket and the average of the person it went to'),
  def(CorePermission.TicketsReplyReact, 'التفاعل على الردود في التذكرة', 'React to the replies of a ticket'),
  def(CorePermission.TicketsSetupView, 'عرض صفحة إعداد التذاكر', 'View the ticket setup page', WIDE),
  def(CorePermission.TicketsSetupEdit, 'تعديل استقبال الجهة ومُهَلها', 'Edit a unit\'s reception and durations', WIDE),
  def(CorePermission.TicketsTypeCreate, 'إضافة نوع تذكرة', 'Add a ticket type', WIDE),
  def(CorePermission.TicketsTypeUpdate, 'تعديل نوع تذكرة', 'Edit a ticket type', WIDE),
  def(CorePermission.TicketsTypeDelete, 'حذف نوع تذكرة', 'Delete a ticket type', WIDE),
  def(CorePermission.TicketsArchive, 'أرشفة التذاكر المغلقة (تخفيها من قوائمي أنا فقط): ذاتي = تذاكري، وحدة / وحدة وما تحتها / شركة / الكل = وتذاكر من في هذا النطاق', 'Archive closed tickets (hides them from my own lists only): own = my tickets; unit / unit and below / company / all = also those of the people in that scope', WIDE),
  def(CorePermission.TicketsArchiveView, 'عرض مؤرشفة التذاكر الخاصة بي', 'View my archive of tickets'),
  def(CorePermission.TicketsRestore, 'استرجاع تذكرة من أرشيفي (بالنطاق نفسه كالأرشفة)', 'Restore a ticket from my archive (the same reach as archiving)', WIDE),
  def(CorePermission.TicketsSettingsEdit, 'تعديل مدة الأرشفة التلقائية للتذاكر المغلقة', 'Edit the days after which closed tickets are archived automatically'),
  def(CorePermission.TicketsFiguresView, 'عرض صفحة أداء التذاكر', 'View the ticket figures page', WIDE),
  def(CorePermission.TicketsFiguresExport, 'تنزيل تقرير أداء التذاكر (PDF وExcel)', 'Download the ticket figures report (PDF and Excel)', WIDE),
];
