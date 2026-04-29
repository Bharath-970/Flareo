import { Module } from '@nestjs/common';
import { CostSyncService } from './cost-sync.service';
import { CostSyncScheduler } from './cost-sync.scheduler';
import { CostSyncController } from './cost-sync.controller';
import { CloudAccountsModule } from '../cloud-accounts/cloud-accounts.module';

@Module({
  imports: [CloudAccountsModule],
  controllers: [CostSyncController],
  providers: [CostSyncService, CostSyncScheduler],
  exports: [CostSyncService],
})
export class CostSyncModule {}
