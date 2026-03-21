import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { CloudActionsService } from './cloud-actions.service';

@Injectable()
export class CloudActionsScheduler {
  private readonly logger = new Logger(CloudActionsScheduler.name);

  constructor(private readonly service: CloudActionsService) {}

  @Cron(CronExpression.EVERY_HOUR)
  async unSnoozeExpired(): Promise<void> {
    await this.service.unSnoozeExpired();
  }

  @Cron(CronExpression.EVERY_6_HOURS)
  async expireRollbacks(): Promise<void> {
    await this.service.expireRollbacks();
  }
}
