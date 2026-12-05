import { expect, test, type Page } from '@playwright/test';
import { BasePage } from '../pages/base.page';
import { adminModeOnViaApi } from '../support/admin-mode';
import { ADMIN_STATE } from '../support/fixtures';
import { uniqueTag } from '../support/org-data';

class Screen extends BasePage {}
test.use({ storageState: ADMIN_STATE });
test.beforeEach(async ({ page }) => adminModeOnViaApi(page));

const ORIGIN = { origin: 'http://localhost:4173' };

/** A project whose manager is the signed-in administrator, so the administrator joins its team with the manager role (the first seeded role holds every key). */
async function projectOfAdmin(page: Page, name: string): Promise<string> {
  const me = (await (await page.request.get('/api/me')).json()) as { id: string };
  const made = await page.request.post('/api/projects', { data: { name, managerUserId: me.id, startDate: '2026-11-24', endDate: '2027-11-23' }, headers: ORIGIN });
  expect(made.ok()).toBe(true);
  return ((await made.json()) as { id: string }).id;
}

test.describe('Inside a project: the page, the tabs, the team, the stages, the stakeholders and the files (FR-265)', () => {
  test('the page opens from the list with its hero and only the built tabs, and is accessible', async ({ page }) => {
    const name = `مشروع ${uniqueTag('shell')}`;
    const id = await projectOfAdmin(page, name);
    await page.goto(`/projects/${id}`);
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    const tabs = page.getByRole('navigation', { name: 'أقسام المشروع' });
    for (const label of ['نظرة عامة', 'الخطة', 'الملفات', 'أصحاب المصلحة', 'الإعدادات']) await expect(tabs.getByRole('link', { name: label })).toBeVisible();
    for (const label of ['الطلبات', 'السجلات', 'المستهدفات']) await expect(tabs.getByRole('link', { name: label, exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'إنشاء رابط الجهة المالكة' })).toBeDisabled();
    await expect(page.getByRole('region', { name: 'مراحل المشروع' })).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
  });

  test('settings: the team shows the manager, the stage lists skip an item, and the log records it', async ({ page }, testInfo) => {
    const id = await projectOfAdmin(page, `مشروع ${uniqueTag('settings')}`);
    await page.goto(`/projects/${id}/settings`);
    await expect(page.getByRole('tab', { name: 'الفريق والأدوار' })).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
    if (testInfo.project.name === 'mobile') return;
    await expect(page.getByRole('table').first()).toBeVisible();

    await page.getByRole('tab', { name: 'المراحل والقوائم' }).click();
    const stage = page.getByRole('region', { name: 'التأسيس' });
    await expect(stage.getByText('المرحلة الحالية')).toBeVisible();
    await stage.getByRole('button', { name: 'تخطي', exact: true }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('سبب التخطي').fill('لن ينفذ الآن');
    await dialog.getByRole('button', { name: 'تخطي البند' }).click();
    await expect(page.getByText('تُخطّي البند').first()).toBeVisible();
    await expect(stage.getByText('متخطى: لن ينفذ الآن')).toBeVisible();

    await page.getByRole('tab', { name: 'سجلات المشروع' }).click();
    await expect(page.getByRole('cell', { name: 'تُخطّي البند' }).first()).toBeVisible();
  });

  test('stakeholders: adds one, grants access and shows the password once', async ({ page }, testInfo) => {
    const id = await projectOfAdmin(page, `مشروع ${uniqueTag('stake')}`);
    await page.goto(`/projects/${id}/stake`);
    await expect(page.getByRole('searchbox', { name: 'بحث في أصحاب المصلحة' })).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
    if (testInfo.project.name === 'mobile') return;

    await page.getByRole('button', { name: 'صاحب مصلحة' }).click();
    const form = page.getByRole('dialog', { name: 'صاحب مصلحة جديد' });
    await form.getByLabel('الاسم *').fill('منى القحطاني');
    await form.getByLabel('الإيميل *').fill(`mona.${uniqueTag('s')}@mot.example`);
    await form.getByRole('button', { name: 'حفظ' }).click();
    await expect(page.getByText('أُضيف صاحب المصلحة.')).toBeVisible();
    const row = page.getByRole('row', { name: /منى القحطاني/ });
    await row.getByRole('button', { name: 'منح وصول إلى الرابط' }).click();
    const password = page.getByRole('dialog', { name: 'كلمة السر لـ منى القحطاني' });
    await expect(password.getByText('تظهر كلمة السر مرة واحدة')).toBeVisible();
    await expect(password.getByLabel('كلمة السر')).toHaveValue(/^[a-zA-Z2-9]{12}$/);
    await password.getByRole('button', { name: 'إغلاق' }).first().click();
    await expect(row.getByText('الرابط معطّل')).toBeVisible();
  });

  test('files: adds a link under a document and shows it with its count', async ({ page }, testInfo) => {
    const id = await projectOfAdmin(page, `مشروع ${uniqueTag('files')}`);
    await page.goto(`/projects/${id}/files`);
    await expect(page.getByRole('searchbox', { name: 'بحث في الملفات' })).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
    if (testInfo.project.name === 'mobile') return;

    await page.getByRole('button', { name: 'إضافة ملف أو رابط' }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('أو رابط').fill('https://example.com/charter');
    await dialog.getByRole('button', { name: 'إضافة' }).click();
    await expect(page.getByText(/أُضيف 1 إلى الوثيقة/)).toBeVisible();
    await expect(page.getByText('1 ملف').first()).toBeVisible();
  });

  test('settings: billing path moves a stage, deleted items starts empty, details change the last level and hide a section from the bar', async ({ page }, testInfo) => {
    const id = await projectOfAdmin(page, `مشروع ${uniqueTag('more')}`);
    await page.goto(`/projects/${id}/settings?tab=invoice`);
    await expect(page.getByRole('heading', { name: 'مسار الفوترة' })).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
    if (testInfo.project.name === 'mobile') return;

    await page.getByRole('button', { name: 'تأخير المرحلة' }).first().click();
    await expect(page.getByText('أُخّرت المرحلة').first()).toBeVisible();
    await page.getByRole('tab', { name: 'المحذوفات' }).click();
    await expect(page.getByText('لا محذوفات.')).toBeVisible();
    await page.getByRole('tab', { name: 'تفاصيل المشروع' }).click();
    await page.getByRole('button', { name: 'نشاط عام', exact: true }).click();
    await expect(page.getByText('آخر مستوى: النشاط العام (3 مستويات)').first()).toBeVisible();
    await page.getByRole('switch', { name: 'الملفات' }).click();
    await expect(page.getByRole('navigation', { name: 'أقسام المشروع' }).getByRole('link', { name: 'الملفات' })).toHaveCount(0);
    await new Screen(page).expectNoSeriousA11yIssues();
  });

  test('plan: builds a plan in edit mode, saves a draft, publishes, and updates progress in the table', async ({ page }, testInfo) => {
    const id = await projectOfAdmin(page, `مشروع ${uniqueTag('plan')}`);
    await page.goto(`/projects/${id}/plan`);
    await expect(page.getByText('لا خطة لهذا المشروع بعد.')).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
    if (testInfo.project.name === 'mobile') return;

    await page.getByRole('button', { name: 'تعديل الخطة' }).click();
    await page.getByRole('button', { name: '+ مرحلة' }).click();
    await page.getByLabel('اسم البند 1').fill('التأسيس');
    await page.getByRole('button', { name: 'أضف تحته' }).first().click();
    await page.getByLabel('اسم البند 1.1').fill('دليل التأسيس');
    await page.getByRole('button', { name: 'أضف تحته' }).nth(1).click();
    await page.getByLabel('اسم البند 1.1.1').fill('صياغة');
    await page.getByRole('button', { name: 'أضف تحته' }).nth(2).click();
    await page.getByLabel('اسم البند 1.1.1.1').fill('جمع المتطلبات');
    await new Screen(page).expectNoSeriousA11yIssues();
    await page.getByRole('button', { name: 'حفظ كمسودة' }).click();
    await expect(page.getByText('حُفظت كمسودة').first()).toBeVisible();
    await page.getByRole('button', { name: 'حفظ الخطة' }).click();
    await expect(page.getByText('حُفظت الخطة ونُشرت').first()).toBeVisible();

    await expect(page.getByRole('cell', { name: 'جمع المتطلبات' }).first()).toBeVisible();
    await expect(page.getByText('مسودة محفوظة')).toHaveCount(0);
    await page.getByLabel('«جمع المتطلبات» مكتمل').click();
    await expect(page.getByText('تم تعليمه مكتملًا').first()).toBeVisible();
    await expect(page.getByRole('row', { name: /التأسيس/ }).getByText('100%').first()).toBeVisible();
  });

  test('plan: bulk change, ghost row, undo with the keyboard, plan columns and a saved draft', async ({ page }, testInfo) => {
    const id = await projectOfAdmin(page, `مشروع ${uniqueTag('bulk')}`);
    const put = await page.request.put(`/api/projects/${id}/plan`, { headers: ORIGIN, data: { items: [{ level: 0, name: 'مرحلة' }, { level: 1, name: 'مخرج', start: '2026-12-01', end: '2026-12-05' }, { level: 1, name: 'مخرج ثان', start: '2026-12-06', end: '2026-12-10' }] } });
    expect(put.ok()).toBe(true);
    await page.goto(`/projects/${id}/plan`);
    await expect(page.getByRole('cell', { name: 'مخرج ثان', exact: true }).first()).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
    if (testInfo.project.name === 'mobile') return;

    await page.getByRole('button', { name: 'أعمدة الخطة' }).click();
    await page.getByRole('dialog').getByLabel('المسؤول', { exact: true }).uncheck();
    await page.getByRole('dialog').getByRole('button', { name: 'تم' }).click();
    await expect(page.getByRole('columnheader', { name: 'المسؤول' })).toHaveCount(0);

    await page.getByRole('button', { name: 'تعديل الخطة' }).click();
    await page.getByLabel('تحديد الصف 1.1').check();
    await page.getByLabel('تحديد الصف 1.2').check();
    await expect(page.getByText('2 صف محدد')).toBeVisible();
    await page.getByRole('group', { name: 'ضبط الإنجاز' }).getByRole('button', { name: '50%' }).click();
    await expect(page.getByText('ضُبط الإنجاز على 50%').first()).toBeVisible();
    await expect(page.getByLabel('إنجاز «مخرج»')).toHaveValue('50');
    await page.keyboard.press('Control+z');
    await expect(page.getByLabel('إنجاز «مخرج»')).toHaveValue('0');

    await page.getByRole('button', { name: '+ نشاط عام' }).count();
    await page.getByRole('button', { name: '+ مرحلة' }).last().click();
    await expect(page.getByLabel('اسم البند 2')).toBeVisible();
    await page.keyboard.press('Control+s');
    await expect(page.getByText('حُفظت كمسودة').first()).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
  });

  test('plan: dependencies show a conflict, the Gantt opens with the critical path, the baseline is set, and a CSV is exported and uploaded', async ({ page }, testInfo) => {
    const id = await projectOfAdmin(page, `مشروع ${uniqueTag('gantt')}`);
    const items = [{ level: 0, name: 'مرحلة', ref: 's' }, { level: 1, name: 'مخرج أول', start: '2026-12-01', end: '2026-12-05', ref: 'a' }, { level: 1, name: 'مخرج ثان', start: '2026-12-03', end: '2026-12-08', ref: 'b', dependencies: [{ pred: 'a', type: 'FS', lag: 0 }] }];
    expect((await page.request.put(`/api/projects/${id}/plan`, { headers: ORIGIN, data: { items } })).ok()).toBe(true);
    await page.goto(`/projects/${id}/plan`);
    await expect(page.getByText('تعارض', { exact: true })).toBeVisible();
    await expect(page.getByText('1.1FS')).toBeVisible();
    if (testInfo.project.name === 'mobile') return;

    await page.getByRole('button', { name: 'جدول وجانت' }).click();
    await expect(page.getByRole('img', { name: 'الجدول الزمني للخطة' })).toBeVisible();
    await page.getByRole('button', { name: 'المسار الحرج' }).first().click();
    await expect(page.getByRole('button', { name: 'المسار الحرج' }).first()).toHaveAttribute('aria-pressed', 'true');
    await new Screen(page).expectNoSeriousA11yIssues();

    await page.getByRole('tab', { name: 'بيانات وخط الأساس' }).click();
    await page.getByRole('button', { name: 'اعتماد خط الأساس' }).click();
    await expect(page.getByText('اعتُمد خط الأساس من التواريخ الحالية').first()).toBeVisible();
    await expect(page.getByText('خط الأساس مقترح')).toBeVisible();

    await page.getByRole('tab', { name: 'العرض والتحليل' }).click();
    await page.getByRole('button', { name: 'تصدير' }).click();
    const download = page.waitForEvent('download');
    await page.getByRole('dialog').getByRole('button', { name: 'تنزيل' }).click();
    expect((await download).suggestedFilename()).toMatch(/\.csv$/);

    await page.getByRole('button', { name: 'استيراد' }).click();
    const csv = 'WBS,Level,Name,Start,End\n1,0,مرحلة,,\n1.1,1,مخرج أول,2026-12-10,2026-12-12\n1.2,1,مخرج جديد,2026-12-13,2026-12-14\n';
    await page.getByRole('dialog').locator('input[type=file]').setInputFiles({ name: 'plan.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await expect(page.getByText('3 بند في الملف')).toBeVisible();
    await page.getByRole('button', { name: 'فتح للتعديل' }).click();
    await expect(page.getByLabel('اسم البند 1.2')).toHaveValue('مخرج جديد');
    await new Screen(page).expectNoSeriousA11yIssues();
  });

  test('plan: the dependencies window, typed «1.1FS+2» and «schedule by dependencies» in edit mode', async ({ page }, testInfo) => {
    const id = await projectOfAdmin(page, `مشروع ${uniqueTag('deps')}`);
    const items = [{ level: 0, name: 'مرحلة' }, { level: 1, name: 'مخرج أول', start: '2026-12-01', end: '2026-12-05' }, { level: 1, name: 'مخرج ثان', start: '2026-12-02', end: '2026-12-04' }];
    expect((await page.request.put(`/api/projects/${id}/plan`, { headers: ORIGIN, data: { items } })).ok()).toBe(true);
    await page.goto(`/projects/${id}/plan`);
    if (testInfo.project.name === 'mobile') return;
    await page.getByRole('button', { name: 'تعديل الخطة' }).click();

    await page.getByRole('button', { name: 'اعتماديات' }).nth(1).click();
    await expect(page.getByRole('dialog').getByText('اعتماديات: مخرج ثان')).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'إضافة اعتمادية' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'حفظ' }).click();
    await expect(page.getByText('اختر النشاط السابق في كل سطر')).toBeVisible();
    await page.getByRole('dialog').getByLabel('النشاط السابق').click();
    await page.getByRole('option', { name: '1.1 · مخرج أول' }).click();
    await page.getByRole('dialog').getByLabel('التأخير بالأيام').fill('2');
    await page.getByRole('dialog').getByRole('button', { name: 'حفظ' }).click();
    await expect(page.getByLabel('يعتمد على: البند 1.2')).toHaveValue('1.1FS+2');

    await page.getByLabel('يعتمد على: البند 1.1').fill('1.2');
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('يعتمد على: البند 1.1')).toHaveValue('1.2FS');
    await page.getByRole('tab', { name: 'التواريخ والجدولة' }).click();
    await page.getByRole('button', { name: 'جدولة حسب الاعتماديات' }).click();
    await expect(page.getByText('اعتماديات دائرية: لا يمكن الجدولة')).toBeVisible();
    await page.getByLabel('يعتمد على: البند 1.1').fill('');
    await page.keyboard.press('Tab');
    await page.getByRole('button', { name: 'جدولة حسب الاعتماديات' }).click();
    await expect(page.getByText('جُدوِل 1 نشاطًا حسب الاعتماديات')).toBeVisible();
    await new Screen(page).expectNoSeriousA11yIssues();
  });
});
