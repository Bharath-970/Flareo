import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { CostSyncService } from './cost-sync.service';

@Injectable()
export class CostSyncScheduler {
  private readonly logger = new Logger(CostSyncScheduler.name);

  constructor(private readonly costSyncService: CostSyncService) {}

  // Hourly: sync last 2 days (catches near-real-time updates)
  @Cron(CronExpression.EVERY_HOUR)
  async hourlySyncJob(): Promise<void> {
    this.logger.log('Running hourly cost sync (delta: 2 days)');
    await this.costSyncService.enqueueAllActiveAccounts(2);
  }

  // Nightly at 2 AM: full previous-day reconciliation
  @Cron('0 2 * * *')
  async nightlyReconciliation(): Promise<void> {
    this.logger.log('Running nightly full-day reconciliation (delta: 3 days)');
    await this.costSyncService.enqueueAllActiveAccounts(3);
  }

  // 1st of every month at 6 AM: backfill previous month
  @Cron('0 6 1 * *')
  async monthlyBackfill(): Promise<void> {
    this.logger.log('Running monthly backfill (delta: 35 days)');
    await this.costSyncService.enqueueAllActiveAccounts(35);
  }
}
