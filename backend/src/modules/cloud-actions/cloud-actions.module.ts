import { Module } from '@nestjs/common';
import { CloudActionsService } from './cloud-actions.service';
import { CloudActionsController } from './cloud-actions.controller';
import { CloudActionsScheduler } from './cloud-actions.scheduler';
import { CloudActionsGateway } from './cloud-actions.gateway';
import { AwsActionsProvider } from './providers/aws-actions.provider';
import { GcpActionsProvider } from './providers/gcp-actions.provider';
import { AzureActionsProvider } from './providers/azure-actions.provider';
import { DoActionsProvider } from './providers/do-actions.provider';
import { CloudAccountsModule } from '../cloud-accounts/cloud-accounts.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [CloudAccountsModule, PrismaModule, AuthModule],
  controllers: [CloudActionsController],
  providers: [
    CloudActionsService,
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
