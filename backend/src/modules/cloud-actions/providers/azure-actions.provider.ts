import { Injectable, Logger } from '@nestjs/common';
import { ClientSecretCredential } from '@azure/identity';
import { ComputeManagementClient } from '@azure/arm-compute';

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
}
