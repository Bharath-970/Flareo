import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';

export interface DoCredentials {
  apiToken: string;
}

@Injectable()
export class DoActionsProvider {
  private readonly logger = new Logger(DoActionsProvider.name);
  private readonly baseUrl = 'https://api.digitalocean.com/v2';

  private headers(token: string) {
    return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  }

  async powerOffDroplet(credentials: DoCredentials, dropletId: string): Promise<void> {
    await axios.post(
      `${this.baseUrl}/droplets/${dropletId}/actions`,
      { type: 'power_off' },
      { headers: this.headers(credentials.apiToken), timeout: 30000 },
    );
    this.logger.log(`DigitalOcean droplet ${dropletId} power_off initiated`);
  }

  async powerOnDroplet(credentials: DoCredentials, dropletId: string): Promise<void> {
    await axios.post(
      `${this.baseUrl}/droplets/${dropletId}/actions`,
      { type: 'power_on' },
      { headers: this.headers(credentials.apiToken), timeout: 30000 },
    );
    this.logger.log(`DigitalOcean droplet ${dropletId} power_on initiated (rollback)`);
  }

  async deleteVolume(credentials: DoCredentials, volumeId: string): Promise<void> {
    await axios.delete(
      `${this.baseUrl}/volumes/${volumeId}`,
      { headers: this.headers(credentials.apiToken), timeout: 30000 },
    );
    this.logger.log(`DigitalOcean volume ${volumeId} deleted`);
  }

  async resizeDroplet(credentials: DoCredentials, dropletId: string, targetSize: string): Promise<void> {
    // Droplet must be powered off before resizing
    await this.powerOffDroplet(credentials, dropletId);
    await axios.post(
      `${this.baseUrl}/droplets/${dropletId}/actions`,
      { type: 'resize', size: targetSize, disk: false },
      { headers: this.headers(credentials.apiToken), timeout: 30000 },
    );
    this.logger.log(`DigitalOcean droplet ${dropletId} resize to ${targetSize} initiated`);
  }

  async revertDropletResize(credentials: DoCredentials, dropletId: string, originalSize: string): Promise<void> {
    await axios.post(
      `${this.baseUrl}/droplets/${dropletId}/actions`,
      { type: 'resize', size: originalSize, disk: false },
      { headers: this.headers(credentials.apiToken), timeout: 30000 },
    );
    this.logger.log(`DigitalOcean droplet ${dropletId} resize reverted to ${originalSize} (rollback)`);
  }
}
