import { Injectable, Logger } from '@nestjs/common';
import { EC2Client, StopInstancesCommand, StartInstancesCommand, ReleaseAddressCommand, DeleteVolumeCommand } from '@aws-sdk/client-ec2';

export interface AwsCredentials {
  accessKeyId: string;
  secretAccessKey: string;
  sessionToken?: string;
}

@Injectable()
export class AwsActionsProvider {
  private readonly logger = new Logger(AwsActionsProvider.name);

  private getClient(credentials: AwsCredentials, region: string): EC2Client {
    return new EC2Client({
      region,
      credentials: {
        accessKeyId: credentials.accessKeyId,
        secretAccessKey: credentials.secretAccessKey,
        ...(credentials.sessionToken ? { sessionToken: credentials.sessionToken } : {}),
      },
      requestHandler: { requestTimeout: 30000 } as never,
    });
  }

  async stopInstance(credentials: AwsCredentials, instanceId: string, region: string): Promise<void> {
    const client = this.getClient(credentials, region);
    await client.send(new StopInstancesCommand({ InstanceIds: [instanceId] }));
    this.logger.log(`EC2 instance ${instanceId} stop initiated in ${region}`);
  }

  async releaseElasticIp(credentials: AwsCredentials, allocationId: string, region: string): Promise<void> {
    const client = this.getClient(credentials, region);
    await client.send(new ReleaseAddressCommand({ AllocationId: allocationId }));
    this.logger.log(`Elastic IP ${allocationId} released in ${region}`);
  }

  async deleteVolume(credentials: AwsCredentials, volumeId: string, region: string): Promise<void> {
    const client = this.getClient(credentials, region);
    await client.send(new DeleteVolumeCommand({ VolumeId: volumeId }));
    this.logger.log(`EBS volume ${volumeId} deleted in ${region}`);
  }

  async startInstance(credentials: AwsCredentials, instanceId: string, region: string): Promise<void> {
    const client = this.getClient(credentials, region);
    await client.send(new StartInstancesCommand({ InstanceIds: [instanceId] }));
    this.logger.log(`EC2 instance ${instanceId} start initiated in ${region} (rollback)`);
  }
}
