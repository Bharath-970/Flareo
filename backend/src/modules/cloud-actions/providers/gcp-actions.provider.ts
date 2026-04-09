import { Injectable, Logger } from '@nestjs/common';
import { JWT } from 'google-auth-library';
import axios from 'axios';

export interface GcpCredentials {
  clientEmail: string;
  privateKey: string;
  projectId: string;
}

@Injectable()
export class GcpActionsProvider {
  private readonly logger = new Logger(GcpActionsProvider.name);

  private async getAccessToken(credentials: GcpCredentials): Promise<string> {
    const client = new JWT({
      email: credentials.clientEmail,
      key: credentials.privateKey,
      scopes: ['https://www.googleapis.com/auth/cloud-platform'],
    });
    const token = await client.authorize();
    return token.access_token!;
  }

  async stopComputeInstance(
    credentials: GcpCredentials,
    instanceId: string,
    zone: string,
  ): Promise<void> {
    const token = await this.getAccessToken(credentials);
    const url = `https://compute.googleapis.com/compute/v1/projects/${credentials.projectId}/zones/${zone}/instances/${instanceId}/stop`;
    await axios.post(url, {}, {
      headers: { Authorization: `Bearer ${token}` },
      timeout: 30000,
    });
    this.logger.log(`GCP Compute instance ${instanceId} stop initiated in ${zone}`);
  }

  async startComputeInstance(
    credentials: GcpCredentials,
    instanceId: string,
    zone: string,
  ): Promise<void> {
    const token = await this.getAccessToken(credentials);
    const url = `https://compute.googleapis.com/compute/v1/projects/${credentials.projectId}/zones/${zone}/instances/${instanceId}/start`;
    await axios.post(url, {}, {
      headers: { Authorization: `Bearer ${token}` },
      timeout: 30000,
    });
    this.logger.log(`GCP Compute instance ${instanceId} start initiated in ${zone} (rollback)`);
  }

  async deleteComputeDisk(
    credentials: GcpCredentials,
    diskName: string,
    zone: string,
  ): Promise<void> {
    const token = await this.getAccessToken(credentials);
    const url = `https://compute.googleapis.com/compute/v1/projects/${credentials.projectId}/zones/${zone}/disks/${diskName}`;
    await axios.delete(url, {
      headers: { Authorization: `Bearer ${token}` },
      timeout: 30000,
    });
    this.logger.log(`GCP disk ${diskName} deleted in zone ${zone}`);
  }

  async releaseStaticIp(
    credentials: GcpCredentials,
    addressName: string,
    region: string,
  ): Promise<void> {
    const token = await this.getAccessToken(credentials);
    const url = `https://compute.googleapis.com/compute/v1/projects/${credentials.projectId}/regions/${region}/addresses/${addressName}`;
    await axios.delete(url, {
      headers: { Authorization: `Bearer ${token}` },
      timeout: 30000,
    });
    this.logger.log(`GCP static IP ${addressName} released in region ${region}`);
  }

  async deleteSnapshot(
    credentials: GcpCredentials,
    snapshotName: string,
  ): Promise<void> {
    const token = await this.getAccessToken(credentials);
    const url = `https://compute.googleapis.com/compute/v1/projects/${credentials.projectId}/global/snapshots/${snapshotName}`;
    await axios.delete(url, {
      headers: { Authorization: `Bearer ${token}` },
      timeout: 30000,
    });
    this.logger.log(`GCP snapshot ${snapshotName} deleted`);
  }
}
