import { Injectable, Logger } from '@nestjs/common';
import { EC2Client, StopInstancesCommand, StartInstancesCommand, ReleaseAddressCommand, DeleteVolumeCommand } from '@aws-sdk/client-ec2';
import { S3Client, DeleteBucketCommand, DeleteObjectsCommand, ListObjectVersionsCommand } from '@aws-sdk/client-s3';
import { RDSClient, ModifyDBInstanceCommand } from '@aws-sdk/client-rds';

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

  async deleteS3Bucket(credentials: AwsCredentials, bucketName: string, region: string): Promise<void> {
    const s3 = new S3Client({ region, credentials });
    // Delete all object versions first (required before bucket deletion)
    let keyMarker: string | undefined;
    let versionIdMarker: string | undefined;
    do {
      const list = await s3.send(new ListObjectVersionsCommand({
        Bucket: bucketName,
        KeyMarker: keyMarker,
        VersionIdMarker: versionIdMarker,
      }));
      const objects = [
        ...(list.Versions ?? []).map((v) => ({ Key: v.Key!, VersionId: v.VersionId })),
        ...(list.DeleteMarkers ?? []).map((d) => ({ Key: d.Key!, VersionId: d.VersionId })),
      ];
      if (objects.length > 0) {
        await s3.send(new DeleteObjectsCommand({ Bucket: bucketName, Delete: { Objects: objects } }));
      }
      keyMarker = list.IsTruncated ? list.NextKeyMarker : undefined;
      versionIdMarker = list.IsTruncated ? list.NextVersionIdMarker : undefined;
    } while (keyMarker);
    await s3.send(new DeleteBucketCommand({ Bucket: bucketName }));
    this.logger.log(`S3 bucket ${bucketName} deleted in ${region}`);
  }

  async downsizeRdsInstance(credentials: AwsCredentials, dbInstanceId: string, region: string, targetClass: string): Promise<void> {
    const rds = new RDSClient({ region, credentials });
    await rds.send(new ModifyDBInstanceCommand({
      DBInstanceIdentifier: dbInstanceId,
      DBInstanceClass: targetClass,
      ApplyImmediately: true,
    }));
    this.logger.log(`RDS instance ${dbInstanceId} downsize to ${targetClass} initiated in ${region}`);
  }

  async resizeRdsInstance(credentials: AwsCredentials, dbInstanceId: string, region: string, originalClass: string): Promise<void> {
    const rds = new RDSClient({ region, credentials });
    await rds.send(new ModifyDBInstanceCommand({
      DBInstanceIdentifier: dbInstanceId,
      DBInstanceClass: originalClass,
      ApplyImmediately: true,
    }));
    this.logger.log(`RDS instance ${dbInstanceId} restored to ${originalClass} in ${region} (rollback)`);
  }
}
