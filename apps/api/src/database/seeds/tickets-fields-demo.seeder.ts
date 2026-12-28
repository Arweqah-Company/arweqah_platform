import { Logger, type INestApplicationContext } from '@nestjs/common';
import type { TicketFieldKind, TicketFieldValueInput, TicketTypeInput } from '@arweqah-platform/shared';
import { DataSource } from 'typeorm';
import { AppConfig } from '../../config/app-config.service';
import { AccessContextService } from '../../core/access/application/access-context.service';
import type { AccessContext } from '../../core/access/domain/access-context';
import { FilesService } from '../../core/files/application/files.service';
import { viewerOf } from '../../modules/tickets/application/policies/ticket-viewer';
import { TicketSetupService } from '../../modules/tickets/application/services/ticket-setup.service';
import { TicketsService } from '../../modules/tickets/application/services/tickets.service';

const TYPE_NAME = 'طلب تجريبي: كل أنواع الحقول';

/** A one-pixel picture, for the file field. */
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpV4wAAAABJRU5ErkJggg==', 'base64');

type Option = { id: string; labelAr: string; labelEn: string };
const option = (id: string, labelAr: string, labelEn: string): Option => ({ id, labelAr, labelEn });
const field = (kind: TicketFieldKind, [labelAr, labelEn]: [string, string], { required = false, options = [] }: { required?: boolean; options?: Option[] } = {}) => ({ kind, labelAr, labelEn, required, options });

/** One field of every kind (FR-295). */
const FIELDS = [
  field('text', ['اسم الجهاز', 'Device name'], { required: true }),
  field('long_text', ['وصف المشكلة بالتفصيل', 'What happens, in detail']),
  field('choice', ['الموقع', 'Location'], { required: true, options: [option('riyadh', 'الرياض', 'Riyadh'), option('jeddah', 'جدة', 'Jeddah'), option('dammam', 'الدمام', 'Dammam')] }),
  field('multi_choice', ['البرامج المتأثرة', 'Affected programs'], { options: [option('mail', 'البريد', 'Mail'), option('teams', 'تيمز', 'Teams'), option('office', 'أوفيس', 'Office')] }),
  field('number', ['عدد المتأثرين', 'People affected']),
  field('date', ['تاريخ أول ظهور', 'First seen on']),
  field('yes_no', ['هل يتوقف العمل؟', 'Does work stop?'], { required: true }),
  field('file', ['صورة من الشاشة', 'Screenshot']),
  field('link', ['رابط ذو صلة', 'Related link']),
];

/** The values of one sample ticket, in the order of `FIELDS`; an empty entry leaves the field blank. */
const SAMPLES: { title: string; details: string; urgentReason?: string; values: (TicketFieldValueInput['value'] | 'FILE' | undefined)[] }[] = [
  { title: 'البريد لا يعمل على الحاسب', details: 'تجربة: كل الحقول مملوءة.', urgentReason: 'العميل ينتظر ردًا اليوم', values: ['LAP-1042', 'يظهر خطأ عند فتح البريد.\nالمشكلة من أمس.', 'riyadh', ['mail', 'teams'], 4, '2026-12-20', true, 'FILE', 'https://example.com/error'] },
  { title: 'طلب تثبيت أوفيس', details: 'تجربة: الحقول الإجبارية فقط.', values: ['PC-2207', undefined, 'jeddah', undefined, undefined, undefined, false, undefined, undefined] },
  { title: 'بطء في تيمز أثناء الاجتماعات', details: 'تجربة: بعض الحقول.', values: ['LAP-0031', 'الصوت يتقطع.', 'dammam', ['teams', 'office'], 12, '2026-12-26', false, undefined, undefined] },
];

const typeInput = (handlerId: string): TicketTypeInput => ({
  nameAr: TYPE_NAME,
  nameEn: 'Demo request: every field kind',
  descriptionAr: 'نوع تجريبي لمعاينة شكل الحقول الخاصة',
  descriptionEn: 'A demo type to see how the custom fields look',
  handlerUserIds: [handlerId],
  isPersonal: false,
  isActive: true,
  requesterKinds: ['person', 'unit', 'project'],
  fields: FIELDS,
});

type DemoType = { id: string; fieldIds: string[] };

async function valuesOf(app: INestApplicationContext, userId: string, type: DemoType, sample: (typeof SAMPLES)[number]): Promise<TicketFieldValueInput[]> {
  const values: TicketFieldValueInput[] = [];
  for (const [index, value] of sample.values.entries()) {
    const fieldId = type.fieldIds[index];
    if (!fieldId || value === undefined) continue;
    if (value !== 'FILE') values.push({ fieldId, value });
    else {
      const file = await app.get(FilesService, { strict: false }).upload(userId, { buffer: PIXEL, originalName: 'screen.png', size: PIXEL.length });
      values.push({ fieldId, value: [file.id] });
    }
  }
  return values;
}

async function createDemoType(app: INestApplicationContext, ctx: AccessContext): Promise<DemoType | null> {
  const [desk] = await app.get(DataSource, { strict: false }).query<{ id: string }[]>(`SELECT org_node_id AS id FROM ticket_desks WHERE reception_status = 'active' ORDER BY created_at LIMIT 1`);
  if (!desk) return null;
  const type = await app.get(TicketSetupService, { strict: false }).createType(ctx, desk.id, typeInput(ctx.userId));
  return { id: type.id, fieldIds: type.fields.map((f) => f.id) };
}

/** The demo type already made by an earlier run, with whether the sample tickets are already on it (tickets a person added by hand do not count). */
async function foundDemoType(db: DataSource): Promise<(DemoType & { used: boolean }) | null> {
  const [type] = await db.query<{ id: string; used: boolean }[]>('SELECT t.id, EXISTS (SELECT 1 FROM tickets k WHERE k.type_id = t.id AND k.title = $2) AS used FROM ticket_types t WHERE t.name_ar = $1', [TYPE_NAME, SAMPLES[0]?.title]);
  if (!type) return null;
  const fields = await db.query<{ id: string }[]>('SELECT id FROM ticket_type_fields WHERE type_id = $1 AND is_active ORDER BY sort_order', [type.id]);
  return { ...type, fieldIds: fields.map((f) => f.id) };
}

async function seedTickets(app: INestApplicationContext, ctx: AccessContext, type: DemoType): Promise<void> {
  for (const sample of SAMPLES) {
    const fieldValues = await valuesOf(app, ctx.userId, type, sample);
    await app.get(TicketsService, { strict: false }).create(viewerOf(ctx), { typeId: type.id, title: sample.title, details: sample.details, requesterKind: 'person', priority: sample.urgentReason ? 1 : 0, urgentReason: sample.urgentReason, fieldValues, fileIds: [] });
  }
}

/**
 * Development only (SEED_DEMO_ORG): on the first working ticket desk, a type with a field of every kind and a few tickets that fill them,
 * so the fields can be seen on the screens. Goes through the services, so the same rules apply as on the screen. Idempotent.
 */
export async function seedTicketFieldsDemo(app: INestApplicationContext): Promise<void> {
  const config = app.get(AppConfig, { strict: false });
  if (!config.get('SEED_DEMO_ORG')) return;
  const db = app.get(DataSource, { strict: false });
  const [admin] = await db.query<{ id: string }[]>('SELECT id FROM users WHERE email = $1', [config.get('SEED_ADMIN_EMAIL')?.toLowerCase()]);
  const found = await foundDemoType(db);
  if (!admin || found?.used) return;
  const ctx = await app.get(AccessContextService, { strict: false }).forUser(admin.id);
  if (!ctx) return;
  const type = found ?? (await createDemoType(app, ctx));
  if (!type) return;
  await seedTickets(app, ctx, type);
  new Logger('Seed').log(`Ticket type with every field kind and ${SAMPLES.length} tickets created`);
}
