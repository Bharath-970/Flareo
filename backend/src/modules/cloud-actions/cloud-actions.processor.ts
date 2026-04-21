import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { CloudActionsService, CLOUD_ACTIONS_QUEUE } from './cloud-actions.service';

export interface ActionJobData {
  actionId: string;
  isRollback?: boolean;
}

@Processor(CLOUD_ACTIONS_QUEUE)
export class CloudActionsProcessor {
  private readonly logger = new Logger(CloudActionsProcessor.name);

  constructor(private readonly cloudActionsService: CloudActionsService) {}

  @Process()
  async handleAction(job: Job<ActionJobData>) {
    const { actionId, isRollback } = job.data;

    this.logger.log(
      `Processing action job ${job.id}: action=${actionId} | rollback=${!!isRollback}`,
    );

    try {
      if (isRollback) {
        await this.cloudActionsService.rollbackActionInternal(actionId);
      } else {
        await this.cloudActionsService.executeActionInternal(actionId);
      }

      this.logger.log(`Action job ${job.id} finished successfully`);
    } catch (err) {
      this.logger.error(
        `Action job ${job.id} failed: ${(err as Error).message}`,
        (err as Error).stack,
      );
      throw err;
    }
  }
}
