import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { CostSyncService, COST_SYNC_QUEUE } from './cost-sync.service';
import { CloudProvider } from '@flareo/shared';

export interface SyncJobData {
  cloudAccountId: string;
  organizationId: string;
  provider: CloudProvider;
  startDate: string;
  endDate: string;
}

@Processor(COST_SYNC_QUEUE)
export class CostSyncProcessor {
  private readonly logger = new Logger(CostSyncProcessor.name);

  constructor(private readonly costSyncService: CostSyncService) {}

  @Process()
  async handleSync(job: Job<SyncJobData>) {
    const { cloudAccountId, organizationId, provider, startDate, endDate } = job.data;

    this.logger.log(
      `Processing sync job ${job.id} for account ${cloudAccountId} (${provider})`,
    );

    const start = new Date(startDate);
    const end = new Date(endDate);

    try {
      const result = await this.costSyncService.syncAccount(
        { id: cloudAccountId, organizationId, provider },
        start,
        end,
      );

      this.logger.log(
        `Sync job ${job.id} completed: ${result.recordsSynced} records synced`,
      );
      
      return result;
    } catch (err) {
      this.logger.error(
        `Sync job ${job.id} failed for account ${cloudAccountId}: ${(err as Error).message}`,
        (err as Error).stack,
      );
      throw err;
    }
  }
}
