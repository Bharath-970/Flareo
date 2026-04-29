import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { CloudActionsService } from './cloud-actions.service';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class CloudActionsScheduler {
  private readonly logger = new Logger(CloudActionsScheduler.name);
  private dispatchRunning = false;
  private autopilotRunning = false;

  constructor(
    private readonly service: CloudActionsService,
    private readonly prisma: PrismaService,
  ) {}

  @Cron(CronExpression.EVERY_HOUR)
  async unSnoozeExpired(): Promise<void> {
    await this.service.unSnoozeExpired();
  }

  @Cron(CronExpression.EVERY_6_HOURS)
  async expireRollbacks(): Promise<void> {
    await this.service.expireRollbacks();
  }

  // Dispatch approved actions whose scheduledExecuteAt has passed
  @Cron('* * * * *') // every minute
  async dispatchScheduled(): Promise<void> {
    if (this.dispatchRunning) return;
    this.dispatchRunning = true;
    try {
      await this.service.dispatchScheduledActions();
      await this.service.dispatchApprovedActions();
    } finally {
      this.dispatchRunning = false;
    }
  }

  // Autopilot: auto-approve and execute SAFE reversible actions
  @Cron('*/30 * * * *') // every 30 minutes
  async runAutopilot(): Promise<void> {
    if (this.autopilotRunning) return;
    this.autopilotRunning = true;
    try {
      const orgs = await this.prisma.organization.findMany({
        where: { autoApproveMode: { not: 'DISABLED' } },
        select: { id: true },
      });
      for (const org of orgs) {
        await this.service.runAutopilot(org.id);
      }
    } finally {
      this.autopilotRunning = false;
    }
  }
}
