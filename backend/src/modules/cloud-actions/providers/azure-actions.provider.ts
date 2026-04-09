import { Injectable, Logger } from '@nestjs/common';
import { ClientSecretCredential } from '@azure/identity';
import { ComputeManagementClient, VirtualMachineUpdate } from '@azure/arm-compute';

export interface AzureCredentials {
  tenantId: string;
  clientId: string;
  clientSecret: string;
  subscriptionId: string;
}

@Injectable()
export class AzureActionsProvider {
  private readonly logger = new Logger(AzureActionsProvider.name);

  private getClient(credentials: AzureCredentials): ComputeManagementClient {
    const cred = new ClientSecretCredential(
      credentials.tenantId,
      credentials.clientId,
      credentials.clientSecret,
    );
    return new ComputeManagementClient(cred, credentials.subscriptionId);
  }

  // resourceId format: /subscriptions/{sub}/resourceGroups/{rg}/providers/Microsoft.Compute/virtualMachines/{name}
  private parseVmId(resourceId: string): { resourceGroup: string; vmName: string } {
    const parts = resourceId.split('/');
    const rgIndex = parts.findIndex((p) => p.toLowerCase() === 'resourcegroups');
    const vmIndex = parts.findIndex((p) => p.toLowerCase() === 'virtualmachines');
    if (rgIndex === -1 || vmIndex === -1) throw new Error(`Cannot parse Azure VM resourceId: ${resourceId}`);
    return { resourceGroup: parts[rgIndex + 1], vmName: parts[vmIndex + 1] };
  }

  async stopVm(credentials: AzureCredentials, resourceId: string): Promise<void> {
    const { resourceGroup, vmName } = this.parseVmId(resourceId);
    const client = this.getClient(credentials);
    const poller = await client.virtualMachines.beginDeallocate(resourceGroup, vmName);
    await poller.pollUntilDone();
    this.logger.log(`Azure VM ${vmName} in ${resourceGroup} deallocated`);
  }

  async startVm(credentials: AzureCredentials, resourceId: string): Promise<void> {
    const { resourceGroup, vmName } = this.parseVmId(resourceId);
    const client = this.getClient(credentials);
    const poller = await client.virtualMachines.beginStart(resourceGroup, vmName);
    await poller.pollUntilDone();
    this.logger.log(`Azure VM ${vmName} in ${resourceGroup} started (rollback)`);
  }

  // resourceId format: /subscriptions/{sub}/resourceGroups/{rg}/providers/Microsoft.Compute/disks/{name}
  private parseDiskId(resourceId: string): { resourceGroup: string; diskName: string } {
    const parts = resourceId.split('/');
    const rgIndex = parts.findIndex((p) => p.toLowerCase() === 'resourcegroups');
    const diskIndex = parts.findIndex((p) => p.toLowerCase() === 'disks');
    if (rgIndex === -1 || diskIndex === -1) throw new Error(`Cannot parse Azure disk resourceId: ${resourceId}`);
    return { resourceGroup: parts[rgIndex + 1], diskName: parts[diskIndex + 1] };
  }

  async deleteUnattachedDisk(credentials: AzureCredentials, resourceId: string): Promise<void> {
    const { resourceGroup, diskName } = this.parseDiskId(resourceId);
    const client = this.getClient(credentials);
    const disk = await client.disks.get(resourceGroup, diskName);
    if (disk.managedBy) {
      throw new Error(`Disk ${diskName} is still attached to ${disk.managedBy} — cannot delete`);
    }
    const poller = await client.disks.beginDelete(resourceGroup, diskName);
    await poller.pollUntilDone();
    this.logger.log(`Azure managed disk ${diskName} in ${resourceGroup} deleted`);
  }

  async resizeVm(credentials: AzureCredentials, resourceId: string, targetSize: string): Promise<void> {
    const { resourceGroup, vmName } = this.parseVmId(resourceId);
    const client = this.getClient(credentials);
    const update: VirtualMachineUpdate = { hardwareProfile: { vmSize: targetSize as any } };
    const poller = await client.virtualMachines.beginUpdate(resourceGroup, vmName, update);
    await poller.pollUntilDone();
    this.logger.log(`Azure VM ${vmName} in ${resourceGroup} resized to ${targetSize}`);
  }
}
