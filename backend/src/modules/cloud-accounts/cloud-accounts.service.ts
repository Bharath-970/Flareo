import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateCloudAccountDto } from './dto/create-cloud-account.dto';
import { encryptJson, decryptJson } from '../../common/utils/encryption.util';
import { AwsProvider } from './providers/aws.provider';
import { GcpProvider } from './providers/gcp.provider';
import { AzureProvider } from './providers/azure.provider';
import { DigitalOceanProvider } from './providers/digitalocean.provider';
import { CloudProvider, AccountStatus } from '@flareo/shared';
import { CloudProviderCredentials } from './interfaces/cloud-provider.interface';

@Injectable()
export class CloudAccountsService {
  private readonly logger = new Logger(CloudAccountsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly awsProvider: AwsProvider,
    private readonly gcpProvider: GcpProvider,
    private readonly azureProvider: AzureProvider,
    private readonly doProvider: DigitalOceanProvider,
  ) {}

  async create(organizationId: string, dto: CreateCloudAccountDto) {
    // Check subscription limit
    await this.checkAccountLimit(organizationId);

    // Verify credentials with the provider
    const provider = this.getProvider(dto.provider);
    const credentials = dto.credentials as CloudProviderCredentials;

    const isValid = await provider.verifyCredentials(credentials);
    if (!isValid) {
      throw new BadRequestException(
        'Could not connect to cloud provider. Please verify your credentials.',
      );
    }

    // Get provider account ID
    let accountId: string | undefined;
    try {
      accountId = await provider.getAccountId(credentials);
    } catch {
      // Non-fatal — account ID is informational
    }

    // Encrypt credentials — never store plaintext
    const { ciphertext, iv } = encryptJson(credentials);

    const account = await this.prisma.cloudAccount.create({
      data: {
        organizationId,
        provider: dto.provider,
        name: dto.name,
        accountId,
        encryptedCreds: ciphertext,
        credIv: iv,
        status: AccountStatus.ACTIVE,
        metadata: (dto.metadata ?? undefined) as never,
      },
    });

    this.logger.log(
      `Cloud account created: ${account.id} | provider: ${dto.provider} | org: ${organizationId}`,
    );

    // Return without credentials
    return this.sanitizeAccount(account);
  }

  async findAll(organizationId: string) {
    const accounts = await this.prisma.cloudAccount.findMany({
      where: { organizationId, isActive: true },
      select: {
        id: true,
        provider: true,
        name: true,
        accountId: true,
        status: true,
        lastSyncAt: true,
        lastSyncError: true,
        metadata: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { costRecords: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return accounts;
  }

  async findOne(id: string, organizationId: string) {
    const account = await this.prisma.cloudAccount.findFirst({
      where: { id, organizationId, isActive: true },
      select: {
        id: true,
        provider: true,
        name: true,
        accountId: true,
        status: true,
        lastSyncAt: true,
        lastSyncError: true,
        metadata: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!account) throw new NotFoundException('Cloud account not found');
    return account;
  }

  async rotateCredentials(
    id: string,
    organizationId: string,
    credentials: Record<string, string>,
  ) {
    const account = await this.prisma.cloudAccount.findFirst({
      where: { id, organizationId, isActive: true },
      select: { id: true, provider: true },
    });

    if (!account) throw new NotFoundException('Cloud account not found');

    const provider = this.getProvider(account.provider as CloudProvider);
    const isValid = await provider.verifyCredentials(credentials as CloudProviderCredentials);
    if (!isValid) {
      throw new BadRequestException(
        'Could not verify new credentials with the cloud provider.',
      );
    }

    const { ciphertext, iv } = encryptJson(credentials);

    await this.prisma.cloudAccount.update({
      where: { id },
      data: {
        encryptedCreds: ciphertext,
        credIv: iv,
        status: AccountStatus.ACTIVE,
        lastSyncError: null,
      },
    });

    this.logger.log(`Credentials rotated for account: ${id}`);
    return { success: true };
  }

  async delete(id: string, organizationId: string): Promise<void> {
    const account = await this.prisma.cloudAccount.findFirst({
      where: { id, organizationId },
      select: { id: true },
    });

    if (!account) throw new NotFoundException('Cloud account not found');

    // Soft delete
    await this.prisma.cloudAccount.update({
      where: { id },
      data: { isActive: false },
    });

    this.logger.log(`Cloud account soft-deleted: ${id}`);
  }

  // Internal: used by CostSyncService to get decrypted credentials
  async getDecryptedCredentials(
    accountId: string,
    organizationId: string,
  ): Promise<CloudProviderCredentials> {
    const account = await this.prisma.cloudAccount.findFirst({
      where: { id: accountId, organizationId, isActive: true },
      select: { encryptedCreds: true, credIv: true },
    });

    if (!account) throw new NotFoundException('Cloud account not found');

    return decryptJson<CloudProviderCredentials>(
      account.encryptedCreds,
      account.credIv,
    );
  }

  getProvider(providerType: CloudProvider) {
    switch (providerType) {
      case CloudProvider.AWS:
        return this.awsProvider;
      case CloudProvider.GCP:
        return this.gcpProvider;
      case CloudProvider.AZURE:
        return this.azureProvider;
      case CloudProvider.DIGITALOCEAN:
        return this.doProvider;
      default:
        throw new BadRequestException(`Unsupported provider: ${String(providerType)}`);
    }
  }

  private sanitizeAccount(account: Record<string, unknown>) {
    // NEVER return encrypted creds or IV
    const { ...safe } = account;
    return safe;
  }

  private async checkAccountLimit(organizationId: string): Promise<void> {
    const subscription = await this.prisma.subscription.findUnique({
      where: { organizationId },
      select: { cloudAccountLimit: true },
    });

    if (!subscription) return; // No subscription = trial, allow 3

    const limit = subscription.cloudAccountLimit;
    if (limit === -1) return; // Unlimited

    const count = await this.prisma.cloudAccount.count({
      where: { organizationId, isActive: true },
    });

    if (count >= limit) {
      throw new ForbiddenException(
        `Your plan allows a maximum of ${limit} cloud account(s). Please upgrade to add more.`,
      );
    }
  }
}
