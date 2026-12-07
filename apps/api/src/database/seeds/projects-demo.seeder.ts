import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AppConfig } from '../../config/app-config.service';

const TARGETS = [
  { name: 'اعتماد 24 مخرجًا بعد التحكيم', kind: 'main', indicator: 'مخرجات معتمدة', unit: 'مخرج', value: 24, shared: true, works: [{ name: 'تحكيم الحقائب', planned: 24, achieved: 2 }] },
  { name: 'تدريب المتدربين', kind: 'main', indicator: 'متدربون', unit: 'متدرب', value: 300, shared: true, works: [{ name: 'برنامج تدريب المنسقين', planned: 200, achieved: 30 }, { name: 'التدريب عبر المنصة', planned: 100, achieved: 0 }] },
  { name: 'تنفيذ الورش', kind: 'support', indicator: 'ورش منفذة', unit: 'ورشة', value: 12, shared: false, works: [{ name: 'ورش بناء خطط المشاركة', planned: 8, achieved: 1 }] },
  { name: 'نشر محتوى توعوي', kind: 'support', indicator: 'منشورات', unit: 'منشور', value: 24, shared: false, works: [{ name: 'منشورات التعريف', planned: 18, achieved: 2 }] },
];

const RECORDS = [
  { type: 'risk', title: 'تأخر وصول المحكّمين', status: 'open', severity: 9, shared: true, data: { probability: 3, impact: 3, category: 'schedule', mitigation: 'التواصل المبكر مع بدلاء' } },
  { type: 'risk', title: 'ارتفاع تكلفة القاعات', status: 'open', severity: 8, shared: false, data: { probability: 2, impact: 4, category: 'budget', mitigation: 'التفاوض على عقد سنوي' } },
  { type: 'dec', title: 'اعتماد موقع الورش', status: 'open', severity: null, shared: true, data: { details: 'يحدد موعد الورش الميدانية وحجز القاعات.' } },
  { type: 'lesson', title: 'تأكيد المحكمين قبل بدء التحكيم بأسبوعين', status: null, severity: null, shared: false, data: { category: 'schedule', phase: 'planning', whatHappened: 'تأخر رد بعض المحكمين.', recommendation: 'التأكيد قبل البدء بأسبوعين.' } },
  { type: 'meet', title: 'اجتماع اللجنة التوجيهية الأول', status: null, severity: null, shared: false, data: { kind: 'steering', attendees: [], decisions: ['اعتماد خطة المشروع'], actions: [{ title: 'إرسال محضر الاجتماع', ownerUserId: null, dueOn: null, done: false, doneAt: null, doneBy: null }] } },
];

/** Development only (SEED_DEMO_ORG): example targets (with their works) and records on the oldest project, only while it has none, so the pages and the owner portal can be tried at once. Idempotent. */
@Injectable()
export class ProjectsDemoSeeder {
  private readonly logger = new Logger('Seed');

  constructor(
    private readonly db: DataSource,
    private readonly config: AppConfig,
  ) {}

  async run(adminUserId: string | null): Promise<void> {
    if (!this.config.get('SEED_DEMO_ORG') || !adminUserId) return;
    const project = (await this.db.query<{ id: string }[]>('SELECT id FROM projects WHERE deleted_at IS NULL ORDER BY created_at LIMIT 1'))[0];
    if (!project) return;
    if ((await this.db.query('SELECT 1 FROM project_targets WHERE project_id = $1 LIMIT 1', [project.id])).length === 0) await this.seedTargets(project.id, adminUserId);
    if ((await this.db.query('SELECT 1 FROM project_records WHERE project_id = $1 LIMIT 1', [project.id])).length === 0) await this.seedRecords(project.id, adminUserId);
  }

  private async seedTargets(projectId: string, adminUserId: string): Promise<void> {
    for (const t of TARGETS) {
      const created = await this.db.query<{ id: string }[]>(
        `INSERT INTO project_targets (project_id, name, kind, indicator, unit, target_value, source, shared_with_owner, created_by) VALUES ($1, $2, $3, $4, $5, $6, 'works', $7, $8) RETURNING id`,
        [projectId, t.name, t.kind, t.indicator, t.unit, t.value, t.shared, adminUserId],
      );
      const id = created[0]?.id;
      for (const w of t.works) await this.db.query(`INSERT INTO project_target_works (target_id, name, contribution, planned, achieved) VALUES ($1, $2, 'direct', $3, $4)`, [id, w.name, w.planned, w.achieved]);
    }
    this.logger.log(`${TARGETS.length} sample targets created`);
  }

  private async seedRecords(projectId: string, adminUserId: string): Promise<void> {
    for (const r of RECORDS) {
      await this.db.query(
        `INSERT INTO project_records (project_id, type, title, owner_user_id, recorded_on, status, severity, shared_with_owner, data, created_by) VALUES ($1, $2, $3, $4, current_date, $5, $6, $7, $8::jsonb, $4)`,
        [projectId, r.type, r.title, adminUserId, r.status, r.severity, r.shared, JSON.stringify(r.data)],
      );
    }
    this.logger.log(`${RECORDS.length} sample records created`);
  }
}
