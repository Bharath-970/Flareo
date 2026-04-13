import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { Job } from 'bull';
import { CloudActionsService, CLOUD_ACTIONS_QUEUE } from './cloud-actions.service';
import { CloudAccountsService } from '../cloud-accounts/cloud-accounts.service';
import { AwsActionsProvider } from './providers/aws-actions.provider';
import { GcpActionsProvider } from './providers/gcp-actions.provider';
import { AzureActionsProvider } from './providers/azure-actions.provider';
import { DoActionsProvider } from './providers/do-actions.provider';
import { AwsProvider } from '../cloud-accounts/providers/aws.provider'; // Import AwsProvider
import { CloudProvider, NotificationType, CloudActionType } from '@flareo/shared';

import { getCurrencySymbol } from '../../common/utils/currency.util';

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
    private readonly awsProvider: AwsProvider, // Inject AwsProvider
    private readonly azureActions: AzureActionsProvider,
    private readonly doActions: DoActionsProvider,
    private readonly prisma: PrismaService,
  ) { }

  @Process({ concurrency: 2 })
  async processAction(job: Job<ActionJobData>): Promise<void> {
    const { actionId, isRollback = false } = job.data;
    const action = await this.service.findById(actionId);
    if (!action) {
      this.logger.error(`Action ${actionId} not found in database.`);
      return;
    }

    try {
      // Killswitch check: If autopilot was disabled OR paused while this job was in queue
      const org = action.cloudAccount.organization;
      const isPaused = org.autopilotPausedAt && org.autopilotPausedAt > action.createdAt;
      if ((org.autoApproveMode === 'DISABLED' || isPaused) && !action.approvedBy) {
        this.logger.warn(
          `Aborting autopilot action ${actionId} for org ${action.cloudAccount.organizationId} due to Kill Switch or Pause.`,
        );
        return;
      }

      // READ_ONLY guard
      if (action.cloudAccount.permissionLevel === 'READ_ONLY') {
        throw new Error('This cloud account has read-only permissions. Upgrade permissions in Settings → Cloud Accounts.');
      }

      this.logger.log(`${isRollback ? 'Rolling back' : 'Executing'} action ${actionId}: ${action.type} on ${action.resourceId}`);

      const rawCreds = await this.cloudAccountsService.getDecryptedCredentials(
        action.cloudAccountId,
        action.cloudAccount.organizationId,
      );
      if (!rawCreds) throw new Error(`No credentials found for cloud account ${action.cloudAccountId}`);
      const credentials = rawCreds as Record<string, string>;

      const region = action.region;
      if (!region && action.cloudAccount.provider === CloudProvider.AWS) {
        throw new Error(`Region is required for AWS action ${action.type} on ${action.resourceId}`);
      }

      if (action.cloudAccount.provider === CloudProvider.AWS) {
        await this.executeAwsAction(action.type as CloudActionType, credentials, action.resourceId, region!, action.metadata as Record<string, string> | null, isRollback, action.cloudAccount.organizationId);
      } else if (action.cloudAccount.provider === CloudProvider.GCP) {
        await this.executeGcpAction(action.type as CloudActionType, credentials, action.resourceId, region || '', action.metadata as Record<string, string> | null, isRollback, action.cloudAccount.organizationId);
      } else if (action.cloudAccount.provider === CloudProvider.AZURE) {
        await this.executeAzureAction(action.type as CloudActionType, credentials, action.resourceId, action.metadata as Record<string, string> | null, isRollback, action.cloudAccount.organizationId);
      } else if (action.cloudAccount.provider === CloudProvider.DIGITALOCEAN) {
        await this.executeDoAction(action.type as CloudActionType, credentials, action.resourceId, action.metadata as Record<string, string> | null, isRollback, action.cloudAccount.organizationId);
      }

      const symbol = getCurrencySymbol(action.cloudAccount.organization.currency);

      if (!isRollback) {
        await this.service.markExecuted(actionId);

        const savings = parseFloat(action.estimatedSavings.toString());
        const dailyRate = savings / 30;
        await this.service.createInAppNotification(
          action.cloudAccount.organizationId,
          NotificationType.CLOUD_ACTION_EXECUTED,
          `✅ Saved ${symbol}${savings.toFixed(0)}/month`,
          `${action.resourceId} stopped. You just saved ${symbol}${dailyRate.toFixed(0)}/day. ${!action.isIrreversible ? 'Undo available for 24 hours.' : ''}`,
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
      // Safe error extraction
      const msg = err instanceof Error ? err.message : 
                 typeof err === 'string' ? err : 
                 'Unknown execution error (check logs)';
      
      this.logger.error(`Action ${actionId} ${isRollback ? 'rollback' : 'execution'} failed: ${msg}`);

      if (!isRollback) {
        await this.service.markFailed(actionId, msg);
      }

      await this.service.createInAppNotification(
        action.cloudAccount.organizationId,
        NotificationType.CLOUD_ACTION_FAILED,
        `Action failed: ${action.type.replace(/_/g, ' ')}`,
        `Could not ${isRollback ? 'roll back' : 'action'} resource ${action.resourceId}. ${msg.length < 100 ? 'Error: ' + msg : 'Execution failed, check action details.'}`,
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
    organizationId: string,
  ): Promise<void> {
    // Pre-flight kill switch
    if (!isRollback) {
      const org = await this.prisma.organization.findUnique({
        where: { id: organizationId },
        select: { autopilotPausedAt: true },
      });
      if (org?.autopilotPausedAt) {
        throw new Error(`Autopilot execution blocked: Kill-switch engaged (paused at ${org.autopilotPausedAt})`);
      }
    }

    // Basic resourceId validation for AWS
    if (!resourceId || resourceId.length < 3) {
      throw new Error(`Invalid AWS resource ID format: "${resourceId}"`);
    }
    const creds = {
      accessKeyId: credentials['accessKeyId'] ?? '',
      secretAccessKey: credentials['secretAccessKey'] ?? '',
      sessionToken: credentials['sessionToken'] ?? undefined,
    };

    // Resolve IAM role → temporary credentials
    if (credentials['roleArn']) {
      const temp = await this.awsProvider.getCredentialsFromRole(credentials['roleArn'], credentials['externalId'] ?? '');
      Object.assign(creds, { accessKeyId: temp.accessKeyId!, secretAccessKey: temp.secretAccessKey!, sessionToken: temp.sessionToken });
    }
    if (isRollback) {
      switch (type) {
        case CloudActionType.STOP_EC2_INSTANCE:
          await this.awsActions.startInstance(creds, resourceId, region);
          return;
        case CloudActionType.DOWNSIZE_RDS_INSTANCE: {
          const originalClass = metadata?.['originalClass'];
          if (!originalClass) throw new Error(`Missing 'originalClass' in metadata for RDS rollback on ${resourceId}`);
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
        const targetClass = metadata?.['targetClass'];
        if (!targetClass) throw new Error(`Missing 'targetClass' in metadata for RDS downsize on ${resourceId}`);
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
    organizationId: string,
  ): Promise<void> {
    // Pre-flight kill switch
    if (!isRollback) {
      const org = await this.prisma.organization.findUnique({
        where: { id: organizationId },
        select: { autopilotPausedAt: true },
      });
      if (org?.autopilotPausedAt) {
        throw new Error(`Autopilot execution blocked: Kill-switch engaged (paused at ${org.autopilotPausedAt})`);
      }
    }

    // Basic resourceId validation for GCP
    if (!resourceId || resourceId.length < 3) {
      throw new Error(`Invalid GCP resource ID format: "${resourceId}"`);
    }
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
      // Rollback for GCP actions (e.g., re-create disk, re-assign IP, restore snapshot)
      // These are generally irreversible or require complex re-creation logic,
      // so for now, we'll throw an error if a rollback is attempted for them.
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
      case CloudActionType.RELEASE_GCP_STATIC_IP: {
        const region = metadata?.['region'];
        if (!region) throw new Error('Missing "region" in metadata for RELEASE_GCP_STATIC_IP. Static IPs are regional resources.');
        await this.gcpActions.releaseStaticIp(creds, resourceId, region);
        break;
      }
      case CloudActionType.DELETE_GCP_SNAPSHOT:
        await this.gcpActions.deleteSnapshot(creds, resourceId);
        break;
      default:
        throw new Error(`Unsupported GCP action type: ${type}`);
    }
  }

  private async executeAzureAction(
    type: CloudActionType,
    credentials: Record<string, string>,
    resourceId: string,
    metadata: Record<string, string> | null,
    isRollback: boolean,
    organizationId: string,
  ): Promise<void> {
    // Pre-flight kill switch
    if (!isRollback) {
      const org = await this.prisma.organization.findUnique({
        where: { id: organizationId },
        select: { autopilotPausedAt: true },
      });
      if (org?.autopilotPausedAt) {
        throw new Error(`Autopilot execution blocked: Kill-switch engaged (paused at ${org.autopilotPausedAt})`);
      }
    }

    // Basic resourceId validation for Azure
    if (!resourceId || resourceId.length < 10) {
      throw new Error(`Invalid Azure resource ID format (too short): "${resourceId}"`);
    }
    const creds = {
      tenantId: credentials['tenantId']!,
      clientId: credentials['clientId']!,
      clientSecret: credentials['clientSecret']!,
      subscriptionId: credentials['subscriptionId']!,
    };

    if (isRollback) {
      switch (type) {
        case CloudActionType.STOP_AZURE_VM:
          await this.azureActions.startVm(creds, resourceId);
          return;
        case CloudActionType.RESIZE_AZURE_VM: {
          // For resize rollback, we need the original size from metadata
          // This assumes the metadata contains 'originalSize' when the action was created
          // The frontend should ensure this metadata is passed when creating the action
          const originalSize = metadata?.['originalSize'];
          if (!originalSize) throw new Error('Missing originalSize in metadata for RESIZE_AZURE_VM rollback');
          await this.azureActions.resizeVm(creds, resourceId, originalSize);
          return;
        }
        default:
          throw new Error(`Rollback not supported for Azure action type: ${type}`);
      }
    }

    switch (type) {
      case CloudActionType.STOP_AZURE_VM:
        await this.azureActions.stopVm(creds, resourceId);
        break;
      case CloudActionType.DELETE_AZURE_DISK:
        await this.azureActions.deleteUnattachedDisk(creds, resourceId);
        break;
      case CloudActionType.RESIZE_AZURE_VM: {
        const targetSize = metadata?.['targetSize'];
        if (!targetSize) throw new Error('Missing targetSize in metadata for RESIZE_AZURE_VM');
        await this.azureActions.resizeVm(creds, resourceId, targetSize);
        break;
      }
      default:
        throw new Error(`Unsupported Azure action type: ${type}`);
    }
  }

  private async executeDoAction(
    type: CloudActionType,
    credentials: Record<string, string>,
    resourceId: string,
    metadata: Record<string, string> | null,
    isRollback: boolean,
    organizationId: string,
  ): Promise<void> {
    // Pre-flight kill switch
    if (!isRollback) {
      const org = await this.prisma.organization.findUnique({
        where: { id: organizationId },
        select: { autopilotPausedAt: true },
      });
      if (org?.autopilotPausedAt) {
        throw new Error(`Autopilot execution blocked: Kill-switch engaged (paused at ${org.autopilotPausedAt})`);
      }
    }

    // Basic resourceId validation for DigitalOcean
    if (!resourceId || resourceId.length < 5) {
      throw new Error(`Invalid DigitalOcean resource ID format: "${resourceId}"`);
    }

    const creds = { apiToken: credentials['apiToken']! };

    if (isRollback) {
      switch (type) {
        case CloudActionType.STOP_DO_DROPLET:
          await this.doActions.powerOnDroplet(creds, resourceId);
          return;
        case CloudActionType.RESIZE_DO_DROPLET: {
          const originalSize = metadata?.['originalSize'];
          if (!originalSize) throw new Error('Missing originalSize in metadata for RESIZE_DO_DROPLET rollback');
          await this.doActions.revertDropletResize(creds, resourceId, originalSize);
          return;
        }
        default:
          throw new Error(`Rollback not supported for DO action type: ${type}`);
      }
    }

    switch (type) {
      case CloudActionType.STOP_DO_DROPLET:
        await this.doActions.powerOffDroplet(creds, resourceId);
        break;
      case CloudActionType.DELETE_DO_VOLUME:
        await this.doActions.deleteVolume(creds, resourceId);
        break;
      case CloudActionType.RESIZE_DO_DROPLET: {
        const targetSize = metadata?.['targetSize'];
        if (!targetSize) throw new Error('Missing targetSize in metadata for RESIZE_DO_DROPLET');
        await this.doActions.resizeDroplet(creds, resourceId, targetSize);
        break;
      }
      default:
        throw new Error(`Unsupported DigitalOcean action type: ${type}`);
    }
  }
}
