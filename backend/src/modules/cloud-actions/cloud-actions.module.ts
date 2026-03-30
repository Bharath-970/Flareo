import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { CloudActionsService, CLOUD_ACTIONS_QUEUE } from './cloud-actions.service';
import { CloudActionsController } from './cloud-actions.controller';
import { CloudActionsProcessor } from './cloud-actions.processor';
import { CloudActionsScheduler } from './cloud-actions.scheduler';
import { CloudActionsGateway } from './cloud-actions.gateway';
import { AwsActionsProvider } from './providers/aws-actions.provider';
import { GcpActionsProvider } from './providers/gcp-actions.provider';
import { AzureActionsProvider } from './providers/azure-actions.provider';
import { DoActionsProvider } from './providers/do-actions.provider';
import { CloudAccountsModule } from '../cloud-accounts/cloud-accounts.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { RedisModule } from '../../redis/redis.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    BullModule.registerQueue({ name: CLOUD_ACTIONS_QUEUE }),
    CloudAccountsModule,
    PrismaModule,
    RedisModule,
    AuthModule,
  ],
  controllers: [CloudActionsController],
  providers: [
    CloudActionsService,
    CloudActionsProcessor,
    CloudActionsScheduler,
    CloudActionsGateway,
    AwsActionsProvider,
    GcpActionsProvider,
    AzureActionsProvider,
    DoActionsProvider,
  ],
  exports: [CloudActionsService],
})
export class CloudActionsModule {}
