import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { CloudActionsService, CLOUD_ACTIONS_QUEUE } from './cloud-actions.service';
import { CloudAccountsService } from '../cloud-accounts/cloud-accounts.service';
import { AwsActionsProvider } from './providers/aws-actions.provider';
import { GcpActionsProvider } from './providers/gcp-actions.provider';
import { CloudProvider, NotificationType, CloudActionType } from '@flareo/shared';

interface ActionJobData {
  actionId: string;
}

@Processor(CLOUD_ACTIONS_QUEUE)
export class CloudActionsProcessor {
  private readonly logger = new Logger(CloudActionsProcessor.name);

  constructor(
    private readonly service: CloudActionsService,
    private readonly cloudAccountsService: CloudAccountsService,
    private readonly awsActions: AwsActionsProvider,
    private readonly gcpActions: GcpActionsProvider,
  ) {}

  @Process({ concurrency: 2 })
  async processAction(job: Job<ActionJobData>): Promise<void> {
    const { actionId } = job.data;
    const action = await this.service.findById(actionId);

    this.logger.log(`Executing action ${actionId}: ${action.type} on ${action.resourceId}`);

    try {
      const credentials = await this.cloudAccountsService.getDecryptedCredentials(
        action.cloudAccountId,
        action.cloudAccount.organizationId,
      ) as Record<string, string>;

      const region = action.region ?? 'us-east-1';

      if (action.cloudAccount.provider === CloudProvider.AWS) {
        await this.executeAwsAction(action.type as CloudActionType, credentials, action.resourceId, region, action.metadata as Record<string, string> | null);
      } else if (action.cloudAccount.provider === CloudProvider.GCP) {
        await this.executeGcpAction(action.type as CloudActionType, credentials, action.resourceId, region);
      }

      await this.service.markExecuted(actionId);

      await this.service.createInAppNotification(
        action.cloudAccount.organizationId,
        NotificationType.CLOUD_ACTION_EXECUTED,
        `Action completed: ${action.type.replace(/_/g, ' ')}`,
        `Resource ${action.resourceId} was successfully actioned. Estimated savings: $${parseFloat(action.estimatedSavings.toString()).toFixed(2)}/month.`,
        actionId,
      );

      this.logger.log(`Action ${actionId} executed successfully`);
    } catch (err) {
      const msg = (err as Error).message;
      this.logger.error(`Action ${actionId} failed: ${msg}`);
      await this.service.markFailed(actionId, msg);

      await this.service.createInAppNotification(
        action.cloudAccount.organizationId,
        NotificationType.CLOUD_ACTION_FAILED,
        `Action failed: ${action.type.replace(/_/g, ' ')}`,
        `Could not action resource ${action.resourceId}. Error: ${msg}`,
        actionId,
      );

      throw err; // Let Bull handle retries
    }
  }

  private async executeAwsAction(
    type: CloudActionType,
    credentials: Record<string, string>,
    resourceId: string,
    region: string,
    metadata: Record<string, string> | null,
  ): Promise<void> {
    const creds = {
      accessKeyId: credentials['accessKeyId']!,
      secretAccessKey: credentials['secretAccessKey']!,
      sessionToken: credentials['sessionToken'],
    };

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
      default:
        throw new Error(`Unsupported AWS action type: ${type}`);
    }
  }

  private async executeGcpAction(
    type: CloudActionType,
    credentials: Record<string, string>,
    resourceId: string,
    zone: string,
  ): Promise<void> {
    const creds = {
      clientEmail: credentials['clientEmail']!,
      privateKey: credentials['privateKey']!,
      projectId: credentials['projectId']!,
    };

    switch (type) {
      case CloudActionType.STOP_GCP_COMPUTE:
        await this.gcpActions.stopComputeInstance(creds, resourceId, zone);
        break;
      default:
        throw new Error(`Unsupported GCP action type: ${type}`);
    }
  }
}
