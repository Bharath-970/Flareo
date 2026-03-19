import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { CloudActionsService, CLOUD_ACTIONS_QUEUE } from './cloud-actions.service';
import { CloudActionsController } from './cloud-actions.controller';
import { CloudActionsProcessor } from './cloud-actions.processor';
import { CloudActionsScheduler } from './cloud-actions.scheduler';
import { AwsActionsProvider } from './providers/aws-actions.provider';
import { GcpActionsProvider } from './providers/gcp-actions.provider';
import { CloudAccountsModule } from '../cloud-accounts/cloud-accounts.module';

@Module({
  imports: [
    BullModule.registerQueue({ name: CLOUD_ACTIONS_QUEUE }),
    CloudAccountsModule,
  ],
  controllers: [CloudActionsController],
  providers: [
    CloudActionsService,
    CloudActionsProcessor,
    CloudActionsScheduler,
    AwsActionsProvider,
    GcpActionsProvider,
  ],
  exports: [CloudActionsService],
})
export class CloudActionsModule {}
