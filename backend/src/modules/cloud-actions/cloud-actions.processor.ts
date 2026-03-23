import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { CloudActionsService, CLOUD_ACTIONS_QUEUE } from './cloud-actions.service';
import { CloudAccountsService } from '../cloud-accounts/cloud-accounts.service';
import { AwsActionsProvider } from './providers/aws-actions.provider';
import { GcpActionsProvider } from './providers/gcp-actions.provider';
import { AzureActionsProvider } from './providers/azure-actions.provider';
import { DoActionsProvider } from './providers/do-actions.provider';
import { CloudProvider, NotificationType, CloudActionType } from '@flareo/shared';

interface ActionJobData {
  actionId: string;
  isRollback?: boolean;
}

@Processor(CLOUD_ACTIONS_QUEUE)
export class CloudActionsProcessor {
  private readonly logger = new Logger(CloudActionsProcessor.name);

  constructor(
    private readonly service: CloudActionsService,
    private readonly cloudAccountsService: CloudAccountsService,
    private readonly awsActions: AwsActionsProvider,
    private readonly gcpActions: GcpActionsProvider,
    private readonly azureActions: AzureActionsProvider,
    private readonly doActions: DoActionsProvider,
  ) {}

  @Process({ concurrency: 2 })
  async processAction(job: Job<ActionJobData>): Promise<void> {
    const { actionId, isRollback = false } = job.data;
    const action = await this.service.findById(actionId);

    this.logger.log(`${isRollback ? 'Rolling back' : 'Executing'} action ${actionId}: ${action.type} on ${action.resourceId}`);

    try {
      const rawCreds = await this.cloudAccountsService.getDecryptedCredentials(
        action.cloudAccountId,
        action.cloudAccount.organizationId,
      );
      if (!rawCreds) throw new Error(`No credentials found for cloud account ${action.cloudAccountId}`);
      const credentials = rawCreds as Record<string, string>;

      const region = action.region ?? 'us-east-1';

      if (action.cloudAccount.provider === CloudProvider.AWS) {
        await this.executeAwsAction(action.type as CloudActionType, credentials, action.resourceId, region, action.metadata as Record<string, string> | null, isRollback);
      } else if (action.cloudAccount.provider === CloudProvider.GCP) {
        await this.executeGcpAction(action.type as CloudActionType, credentials, action.resourceId, region, action.metadata as Record<string, string> | null, isRollback);
      } else if (action.cloudAccount.provider === CloudProvider.AZURE) {
        await this.executeAzureAction(action.type as CloudActionType, credentials, action.resourceId, isRollback);
      } else if (action.cloudAccount.provider === CloudProvider.DIGITALOCEAN) {
        await this.executeDoAction(action.type as CloudActionType, credentials, action.resourceId, isRollback);
      }

      if (!isRollback) {
        await this.service.markExecuted(actionId);

        const savings = parseFloat(action.estimatedSavings.toString());
        const dailyRate = savings / 30;
        await this.service.createInAppNotification(
          action.cloudAccount.organizationId,
          NotificationType.CLOUD_ACTION_EXECUTED,
          `✅ Saved ₹${savings.toFixed(0)}/month`,
          `${action.resourceId} stopped. You just saved ₹${dailyRate.toFixed(0)}/day. ${!action.isIrreversible ? 'Undo available for 24 hours.' : ''}`,
          actionId,
        );
      } else {
        await this.service.createInAppNotification(
          action.cloudAccount.organizationId,
          NotificationType.CLOUD_ACTION_EXECUTED,
          `↩️ Action rolled back`,
          `${action.resourceId} has been restored successfully.`,
          actionId,
        );
      }

      this.logger.log(`Action ${actionId} ${isRollback ? 'rolled back' : 'executed'} successfully`);
    } catch (err) {
      const msg = (err as Error).message;
      this.logger.error(`Action ${actionId} ${isRollback ? 'rollback' : 'execution'} failed: ${msg}`);

      if (!isRollback) {
        await this.service.markFailed(actionId, msg);
      }

      await this.service.createInAppNotification(
        action.cloudAccount.organizationId,
        NotificationType.CLOUD_ACTION_FAILED,
        `Action failed: ${action.type.replace(/_/g, ' ')}`,
        `Could not ${isRollback ? 'roll back' : 'action'} resource ${action.resourceId}. Error: ${msg}`,
        actionId,
      );

      throw err;
    }
  }

  private async executeAwsAction(
    type: CloudActionType,
    credentials: Record<string, string>,
    resourceId: string,
    region: string,
    metadata: Record<string, string> | null,
    isRollback: boolean,
  ): Promise<void> {
    const creds = {
      accessKeyId: credentials['accessKeyId']!,
      secretAccessKey: credentials['secretAccessKey']!,
      sessionToken: credentials['sessionToken'],
    };

    if (isRollback) {
      switch (type) {
        case CloudActionType.STOP_EC2_INSTANCE:
          await this.awsActions.startInstance(creds, resourceId, region);
          return;
        case CloudActionType.DOWNSIZE_RDS_INSTANCE: {
          const originalClass = metadata?.['originalClass'] ?? 'db.t3.medium';
          await this.awsActions.resizeRdsInstance(creds, resourceId, region, originalClass);
          return;
        }
        default:
          throw new Error(`Rollback not supported for action type: ${type}`);
      }
    }

    switch (type) {
      case CloudActionType.STOP_EC2_INSTANCE:
        await this.awsActions.stopInstance(creds, resourceId, region);
        break;
      case CloudActionType.RELEASE_ELASTIC_IP:
        await this.awsActions.releaseElasticIp(creds, metadata?.['allocationId'] ?? resourceId, region);
        break;
      case CloudActionType.DELETE_EBS_VOLUME:
        await this.awsActions.deleteVolume(creds, resourceId, region);
        break;
      case CloudActionType.DELETE_S3_BUCKET:
        await this.awsActions.deleteS3Bucket(creds, resourceId, region);
        break;
      case CloudActionType.DOWNSIZE_RDS_INSTANCE: {
        const targetClass = metadata?.['targetClass'] ?? 'db.t3.micro';
        await this.awsActions.downsizeRdsInstance(creds, resourceId, region, targetClass);
        break;
      }
      default:
        throw new Error(`Unsupported AWS action type: ${type}`);
    }
  }

  private async executeGcpAction(
    type: CloudActionType,
    credentials: Record<string, string>,
    resourceId: string,
    zone: string,
    metadata: Record<string, string> | null,
    isRollback: boolean,
  ): Promise<void> {
    const creds = {
      clientEmail: credentials['clientEmail']!,
      privateKey: credentials['privateKey']!,
      projectId: credentials['projectId']!,
    };

    if (isRollback) {
      if (type === CloudActionType.STOP_GCP_COMPUTE) {
        await this.gcpActions.startComputeInstance(creds, resourceId, zone);
        return;
      }
      throw new Error(`Rollback not supported for GCP action type: ${type}`);
    }

    switch (type) {
      case CloudActionType.STOP_GCP_COMPUTE:
        await this.gcpActions.stopComputeInstance(creds, resourceId, zone);
        break;
      case CloudActionType.DELETE_GCS_DISK: {
        const diskZone = metadata?.['zone'] ?? zone;
        await this.gcpActions.deleteComputeDisk(creds, resourceId, diskZone);
        break;
      }
      default:
        throw new Error(`Unsupported GCP action type: ${type}`);
    }
  }

  private async executeAzureAction(
    type: CloudActionType,
    credentials: Record<string, string>,
    resourceId: string,
    isRollback: boolean,
  ): Promise<void> {
    const creds = {
      tenantId: credentials['tenantId']!,
      clientId: credentials['clientId']!,
      clientSecret: credentials['clientSecret']!,
      subscriptionId: credentials['subscriptionId']!,
    };

    if (isRollback) {
      if (type === CloudActionType.STOP_AZURE_VM) {
        await this.azureActions.startVm(creds, resourceId);
        return;
      }
      throw new Error(`Rollback not supported for Azure action type: ${type}`);
    }

    switch (type) {
      case CloudActionType.STOP_AZURE_VM:
        await this.azureActions.stopVm(creds, resourceId);
        break;
      default:
        throw new Error(`Unsupported Azure action type: ${type}`);
    }
  }

  private async executeDoAction(
    type: CloudActionType,
    credentials: Record<string, string>,
    resourceId: string,
    isRollback: boolean,
  ): Promise<void> {
    const creds = { apiToken: credentials['apiToken']! };

    if (isRollback) {
      if (type === CloudActionType.STOP_DO_DROPLET) {
        await this.doActions.powerOnDroplet(creds, resourceId);
        return;
      }
      throw new Error(`Rollback not supported for DO action type: ${type}`);
    }

    switch (type) {
      case CloudActionType.STOP_DO_DROPLET:
        await this.doActions.powerOffDroplet(creds, resourceId);
        break;
      default:
        throw new Error(`Unsupported DigitalOcean action type: ${type}`);
    }
  }
}
