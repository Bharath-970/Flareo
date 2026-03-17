import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { ConfigService } from '@nestjs/config';
import { CostSyncService, COST_SYNC_QUEUE } from './cost-sync.service';
import { CostSyncProcessor } from './cost-sync.processor';
import { CostSyncScheduler } from './cost-sync.scheduler';
import { CostSyncController } from './cost-sync.controller';
import { CloudAccountsModule } from '../cloud-accounts/cloud-accounts.module';

@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        redis: config.get<string>('redis.url', 'redis://localhost:6379'),
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: 'exponential', delay: 10000 },
          removeOnComplete: 100,
          removeOnFail: 50,
        },
      }),
    }),
    BullModule.registerQueue({ name: COST_SYNC_QUEUE }),
    CloudAccountsModule,
  ],
  controllers: [CostSyncController],
  providers: [CostSyncService, CostSyncProcessor, CostSyncScheduler],
  exports: [CostSyncService],
})
export class CostSyncModule {}
