import { Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { Clock } from '../../../../common/application/clock';
import { AppConfig } from '../../../../config/app-config.service';
import { ProjectRequestRemindersService } from '../../application/services/project-request-reminders.service';

/** Every morning at 06:00 (Asia/Riyadh): the notices about the due dates of open requests. Skipped in tests, which call the service themselves. */
@Injectable()
export class ProjectRequestRemindersJob {
  constructor(private readonly reminders: ProjectRequestRemindersService, private readonly config: AppConfig, private readonly clock: Clock) {}

  @Cron('0 6 * * *', { timeZone: 'Asia/Riyadh' })
  async morning(): Promise<void> {
    if (this.config.isTest) return;
    await this.reminders.run(this.clock.now());
  }
}
