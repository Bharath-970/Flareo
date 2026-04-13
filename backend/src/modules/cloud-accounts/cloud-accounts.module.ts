import { Module } from '@nestjs/common';
import { CloudAccountsController } from './cloud-accounts.controller';
import { CloudSetupController } from './cloud-setup.controller';
import { CloudAccountsService } from './cloud-accounts.service';
import { OAuthService } from './oauth.service';
import { AwsProvider } from './providers/aws.provider';
import { GcpProvider } from './providers/gcp.provider';
import { AzureProvider } from './providers/azure.provider';
import { DigitalOceanProvider } from './providers/digitalocean.provider';

@Module({
  controllers: [CloudAccountsController, CloudSetupController],
  providers: [
    CloudAccountsService,
    OAuthService,
    AwsProvider,
    GcpProvider,
    AzureProvider,
    DigitalOceanProvider,
  ],
  exports: [CloudAccountsService],
})
export class CloudAccountsModule {}
