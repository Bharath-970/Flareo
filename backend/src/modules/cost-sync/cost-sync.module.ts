import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { CostSyncService, COST_SYNC_QUEUE } from './cost-sync.service';
import { CostSyncScheduler } from './cost-sync.scheduler';
import { CostSyncController } from './cost-sync.controller';
import { CostSyncProcessor } from './cost-sync.processor';
import { CloudAccountsModule } from '../cloud-accounts/cloud-accounts.module';

@Module({
  imports: [
    CloudAccountsModule,
    BullModule.registerQueue({
      name: COST_SYNC_QUEUE,
    }),
  ],
  controllers: [CostSyncController],
  providers: [CostSyncService, CostSyncScheduler, CostSyncProcessor],
  exports: [CostSyncService],
})
export class CostSyncModule {}
