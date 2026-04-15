import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateCloudAccountDto } from './dto/create-cloud-account.dto';
import { encryptJson, decryptJson } from '../../common/utils/encryption.util';
import { AwsProvider } from './providers/aws.provider';
import { GcpProvider } from './providers/gcp.provider';
import { AzureProvider } from './providers/azure.provider';
import { DigitalOceanProvider } from './providers/digitalocean.provider';
import { OAuthService } from './oauth.service';
import { CloudProvider, AccountStatus } from '@flareo/shared';
import { CloudProviderCredentials } from './interfaces/cloud-provider.interface';

@Injectable()
export class CloudAccountsService {
  private readonly logger = new Logger(CloudAccountsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
    private readonly awsProvider: AwsProvider,
    private readonly gcpProvider: GcpProvider,
    private readonly azureProvider: AzureProvider,
    private readonly doProvider: DigitalOceanProvider,
    private readonly oauthService: OAuthService,
  ) { }

  async create(organizationId: string, dto: CreateCloudAccountDto) {
    // Check subscription limit
    await this.checkAccountLimit(organizationId);

    // ── AWS IAM Role path ──────────────────────────────────────────────────────
    if (dto.provider === CloudProvider.AWS && dto.roleArn) {
      const externalId = dto.externalId ?? '';
      const isValid = await this.awsProvider.verifyRole(dto.roleArn, externalId);
      if (!isValid) {
        throw new BadRequestException(
          'Could not assume the IAM role. Verify the role ARN and external ID, and ensure the trust policy is correct.',
        );
      }

      // Get account ID via the role
      let accountId: string | undefined;
      try {
        const creds = await this.awsProvider.getCredentialsFromRole(dto.roleArn, externalId);
        accountId = await this.awsProvider.getAccountId(creds);
      } catch {
        // Non-fatal
      }

      // Store only the role ARN (no long-lived keys)
      const { ciphertext, iv } = encryptJson({ roleArn: dto.roleArn });

      // Verify write permissions if requested
      let actualPermissionLevel = dto.permissionLevel ?? 'READ_ONLY';
      if (actualPermissionLevel === 'READ_WRITE') {
        const tempCreds = await this.awsProvider.getCredentialsFromRole(dto.roleArn, externalId);
        const hasWrite = await this.awsProvider.verifyWritePermissions(tempCreds);
        if (!hasWrite) {
          throw new BadRequestException(
            'Optimization permissions not detected. Please ensure the FlareoOptimizationPolicy is attached to your IAM role.',
          );
        }
      }

      const account = await this.prisma.cloudAccount.create({
        data: {
          organizationId,
          provider: dto.provider,
          name: dto.name,
          accountId,
          encryptedCreds: ciphertext,
          credIv: iv,
          connectionType: 'role',
          permissionLevel: actualPermissionLevel,
          externalId,
          status: AccountStatus.ACTIVE,
          metadata: (dto.metadata ?? undefined) as never,
        },
      });

      this.logger.log(
        `Cloud account (IAM Role) created: ${account.id} | org: ${organizationId}`,
      );

      // Trigger immediate cost sync for the newly connected account
      this.eventEmitter.emit('cloud.account.created', {
        cloudAccountId: account.id,
        organizationId,
        provider: dto.provider,
      });

      return this.sanitizeAccount(account);
    }

    // ── Standard keys path ────────────────────────────────────────────────────
    if (!dto.credentials) {
      throw new BadRequestException(
        'Either credentials or roleArn must be provided.',
      );
    }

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
        connectionType: 'keys',
        status: AccountStatus.ACTIVE,
        metadata: (dto.metadata ?? undefined) as never,
      },
    });

    this.logger.log(
      `Cloud account created: ${account.id} | provider: ${dto.provider} | org: ${organizationId}`,
    );

    // Trigger immediate cost sync for the newly connected account
    this.eventEmitter.emit('cloud.account.created', {
      cloudAccountId: account.id,
      organizationId,
      provider: dto.provider,
    });

    return this.sanitizeAccount(account);
  }

  /**
   * Create a cloud account from an OAuth callback.
   * Called by the controller after the provider redirects back with a code.
   */
  async createFromOAuth(provider: string, code: string, stateStr: string): Promise<void> {
    // 1. Verify and decode state JWT
    const state = this.oauthService.verifyStateToken(stateStr);
    const { userId: _, orgId, accountName, projectId, subscriptionId } = state;

    // 2. Check subscription limit
    await this.checkAccountLimit(orgId);

    // 3. Exchange code for tokens
    const tokens = await this.oauthService.exchangeCode(provider, code);

    // 4. Get provider account ID (verify the token works)
    const accountId = await this.oauthService.getAccountId(provider, tokens.accessToken, {
      projectId,
      subscriptionId,
    });

    // 5. Build credentials payload for storage
    let credsPayload: CloudProviderCredentials;
    if (provider === 'DIGITALOCEAN') {
      // DO provider uses apiToken field
      credsPayload = {
        accessToken: tokens.accessToken,
        apiToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      };
    } else {
      credsPayload = {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        projectId,
        subscriptionId,
      };
    }

    // 6. Encrypt and persist
    const { ciphertext, iv } = encryptJson(credsPayload);
    const cloudProvider = provider as CloudProvider;

    const account = await this.prisma.cloudAccount.create({
      data: {
        organizationId: orgId,
        provider: cloudProvider,
        name: accountName,
        accountId,
        encryptedCreds: ciphertext,
        credIv: iv,
        connectionType: 'oauth',
        tokenExpiresAt: tokens.expiresAt,
        status: AccountStatus.ACTIVE,
      },
    });

    this.logger.log(
      `Cloud account (OAuth) created: ${account.id} | provider: ${provider} | org: ${orgId}`,
    );

    // Trigger immediate cost sync for the newly connected account
    this.eventEmitter.emit('cloud.account.created', {
      cloudAccountId: account.id,
      organizationId: orgId,
      provider: cloudProvider,
    });
  }

  async findAll(organizationId: string) {
    if (!organizationId) {
      throw new BadRequestException('Organization identifier is required');
    }

    const accounts = await this.prisma.cloudAccount.findMany({
      where: { organizationId, isActive: true },
      select: {
        id: true,
        provider: true,
        name: true,
        accountId: true,
        connectionType: true,
        permissionLevel: true,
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
        connectionType: true,
        permissionLevel: true,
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
        connectionType: 'keys',
        status: AccountStatus.ACTIVE,
        lastSyncError: null,
      },
    });

    this.logger.log(`Credentials rotated for account: ${id}`);
    return { success: true };
  }

  async upgradePermissions(accountId: string, organizationId: string): Promise<void> {
    const account = await this.prisma.cloudAccount.findFirst({
      where: { id: accountId, organizationId, isActive: true },
      select: {
        id: true,
        provider: true,
        connectionType: true,
        encryptedCreds: true,
        credIv: true,
        externalId: true,
      },
    });

    if (!account) throw new NotFoundException('Cloud account not found');
    if (account.provider !== CloudProvider.AWS || account.connectionType !== 'role') {
      throw new BadRequestException('Permission upgrade is only supported for AWS IAM Role accounts.');
    }

    const creds = decryptJson<CloudProviderCredentials>(account.encryptedCreds, account.credIv);
    const resolvedCreds = await this.awsProvider.getCredentialsFromRole(creds.roleArn!, account.externalId ?? '');

    const hasWritePermissions = await this.awsProvider.verifyWritePermissions(resolvedCreds);
    if (!hasWritePermissions) {
      throw new BadRequestException('Write policy not detected. Add the inline policy to your IAM role and try again.');
    }

    await this.prisma.cloudAccount.update({ where: { id: accountId }, data: { permissionLevel: 'READ_WRITE' } });
    this.logger.log(`Cloud account ${accountId} permission level upgraded to READ_WRITE.`);
  }

  async delete(id: string, organizationId: string): Promise<void> {
    const account = await this.prisma.cloudAccount.findFirst({
      where: { id, organizationId },
      select: { id: true },
    });

    if (!account) throw new NotFoundException('Cloud account not found');

    await this.prisma.cloudAccount.update({
      where: { id },
      data: { isActive: false },
    });

    this.logger.log(`Cloud account soft-deleted: ${id}`);
  }

  /**
   * Internal: used by CostSyncService to get decrypted, ready-to-use credentials.
   * Handles keys, IAM Role, and OAuth (with automatic token refresh).
   */
  async getDecryptedCredentials(
    accountId: string,
    organizationId: string,
  ): Promise<CloudProviderCredentials> {
    const account = await this.prisma.cloudAccount.findFirst({
      where: { id: accountId, organizationId, isActive: true },
      select: {
        encryptedCreds: true,
        credIv: true,
        connectionType: true,
        externalId: true,
        tokenExpiresAt: true,
        provider: true,
        permissionLevel: true, // Include permissionLevel for potential checks
      },
    });

    if (!account) throw new NotFoundException('Cloud account not found');

    const creds = decryptJson<CloudProviderCredentials>(account.encryptedCreds, account.credIv);

    // ── IAM Role: return { roleArn, externalId } ──────────────────────────────
    if (account.connectionType === 'role') {
      return { ...creds, externalId: account.externalId ?? undefined };
    }

    // ── OAuth: refresh token if expired ───────────────────────────────────────
    if (account.connectionType === 'oauth') {
      const isExpired = account.tokenExpiresAt && account.tokenExpiresAt < new Date();
      if (isExpired && creds.refreshToken) {
        try {
          const refreshed = await this.oauthService.refreshAccessToken(
            account.provider,
            creds.refreshToken,
          );
          // Persist refreshed token
          const updated: CloudProviderCredentials = {
            ...creds,
            accessToken: refreshed.accessToken,
            refreshToken: refreshed.refreshToken ?? creds.refreshToken,
            // Keep apiToken in sync for DO
            ...(creds.apiToken ? { apiToken: refreshed.accessToken } : {}),
          };
          const { ciphertext, iv } = encryptJson(updated);
          await this.prisma.cloudAccount.update({
            where: { id: accountId },
            data: { encryptedCreds: ciphertext, credIv: iv, tokenExpiresAt: refreshed.expiresAt },
          });
          return updated;
        } catch (err) {
          this.logger.error(`OAuth token refresh failed for ${accountId}: ${(err as Error).message}`);
          // Return expired creds — the sync job will mark the account as ERROR
        }
      }
      return creds;
    }

    // ── Default: keys ─────────────────────────────────────────────────────────
    return creds;
  }

  async getAwsSetupInstructions(organizationId: string) {
    // Use the full organization UUID as the external ID.
    // This is a globally unique, high-entropy value — no truncation needed.
    // The CloudFormation param_ExternalId is set to this value, and the same
    // value is sent when calling sts:AssumeRole, so they MUST match exactly.
    const externalId = organizationId;
    const flareoAccountId =
      process.env['FLAREO_AWS_ACCOUNT_ID'] ?? process.env['AWS_MASTER_ACCOUNT_ID'];

    if (!flareoAccountId) {
      this.logger.error('FLAREO_AWS_ACCOUNT_ID is not set. AWS IAM Role connection will fail.');
      // Fail-fast: if the master account ID isn't configured, IAM role creation will always fail.
      throw new BadRequestException('Server is not configured for AWS connections. Please contact support.');
    }

    this.logger.log(`Generated AWS setup instructions for org: ${organizationId}`);
    
    return {
      externalId,
      flareoAccountId,
    };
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
    const { encryptedCreds: _, credIv: __, ...safe } = account;
    return safe;
  }

  private async checkAccountLimit(organizationId: string): Promise<void> {
    const subscription = await this.prisma.subscription.findUnique({
      where: { organizationId },
      select: { cloudAccountLimit: true },
    });

    if (!subscription) return; // No subscription = trial, allow default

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
