import { Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../../prisma/prisma.service';
import { CloudAccountsService } from '../cloud-accounts/cloud-accounts.service';
// CloudAccount type will be fully available after `prisma generate`
type CloudAccount = { id: string; provider: string; encryptedCreds: string; credIv: string; organizationId: string };
import { SyncStatus } from '@flareo/shared';
import { CostDataPoint } from '../cloud-accounts/interfaces/cloud-provider.interface';
import { CloudProvider } from '@flareo/shared';
import { subDays, startOfDay, endOfDay } from 'date-fns';
import Decimal from 'decimal.js';

export interface SyncJobData {
  cloudAccountId: string;
  organizationId: string;
  provider: CloudProvider;
  startDate: string; // ISO string
  endDate: string;
}

@Injectable()
export class CostSyncService implements OnModuleInit {
  private readonly logger = new Logger(CostSyncService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudAccountsService: CloudAccountsService,
    private readonly eventEmitter: EventEmitter2,
  ) { }

  async onModuleInit(): Promise<void> {
    this.logger.log('Cost sync service initialized');
  }

  async enqueueAllActiveAccounts(daysDelta = 2): Promise<void> {
    const accounts = await this.prisma.cloudAccount.findMany({
      where: { isActive: true, status: 'ACTIVE' as const },
      select: { id: true, organizationId: true, provider: true },
    });

    const startDate = startOfDay(subDays(new Date(), daysDelta));
    const endDate = endOfDay(new Date());

    let processed = 0;
    for (const account of accounts) {
      await this.runSyncJob({
        cloudAccountId: account.id,
        organizationId: account.organizationId,
        provider: account.provider as CloudProvider,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
      });
      processed++;
    }

    this.logger.log(
      `Processed ${processed} sync jobs (delta: ${daysDelta} days)`,
    );
  }

  /**
   * Listen for newly connected cloud accounts and trigger an immediate sync.
   * Fetches the last 30 days of cost data so the dashboard isn't empty on first load.
   */
  @OnEvent('cloud.account.created')
  async onAccountCreated(payload: { cloudAccountId: string; organizationId: string; provider: CloudProvider }): Promise<void> {
    this.logger.log(`Immediate sync triggered for new account: ${payload.cloudAccountId}`);

    const startDate = startOfDay(subDays(new Date(), 30));
    const endDate = endOfDay(new Date());

    this.launchSyncJob({
      cloudAccountId: payload.cloudAccountId,
      organizationId: payload.organizationId,
      provider: payload.provider,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
    });
  }

  async getRecentJobs(organizationId: string) {
    return this.prisma.syncJob.findMany({
      where: {
        cloudAccount: {
          organizationId,
        },
      },
      select: {
        id: true,
        status: true,
        startedAt: true,
        completedAt: true,
        cloudAccount: {
          select: {
            name: true,
            provider: true,
          },
        },
      },
      orderBy: [{ startedAt: 'desc' }, { createdAt: 'desc' }],
      take: 25,
    });
  }

  async queueManualSync(
    accountId: string,
    organizationId: string,
  ): Promise<void> {
    const account = await this.prisma.cloudAccount.findFirst({
      where: { id: accountId, organizationId, isActive: true },
      select: { id: true, organizationId: true, provider: true },
    });

    if (!account) {
      throw new NotFoundException('Cloud account not found');
    }

    const startDate = subDays(new Date(), 30);
    const endDate = new Date();

    this.launchSyncJob({
      cloudAccountId: account.id,
      organizationId: account.organizationId,
      provider: account.provider as CloudProvider,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
    });
  }

  async syncAccount(
    account: Pick<CloudAccount, 'id' | 'organizationId' | 'provider'>,
    startDate: Date,
    endDate: Date,
  ): Promise<{ recordsSynced: number }> {
    this.logger.log(`Starting sync for account ${account.id} (${account.provider}) from ${startDate} to ${endDate}`);
    
    const syncJob = await this.prisma.syncJob.create({
      data: {
        cloudAccountId: account.id,
        status: SyncStatus.RUNNING,
        startDate,
        endDate,
        startedAt: new Date(),
      },
    });

    try {
      // Get decrypted credentials
      this.logger.log(`Fetching decrypted credentials for account ${account.id}`);
      const credentials = await this.cloudAccountsService.getDecryptedCredentials(
        account.id,
        account.organizationId,
      );

      // Fetch cost data from provider
      this.logger.log(`Getting provider instance for ${account.provider}`);
      const provider = this.cloudAccountsService.getProvider(
        account.provider as CloudProvider,
      );
      
      this.logger.log(`Fetching cost data from ${account.provider} for account ${account.id}`);
      const costData = await provider.getCostData(credentials, startDate, endDate);
      this.logger.log(`Fetched ${costData.length} cost data points from ${account.provider}`);

      // Upsert cost records
      this.logger.log(`Upserting cost records for account ${account.id}`);
      const recordsSynced = await this.upsertCostRecords(account.id, costData);
      this.logger.log(`Upserted ${recordsSynced} records for account ${account.id}`);

      // Rebuild daily summaries for the date range
      this.logger.log(`Rebuilding daily summaries for account ${account.id}`);
      await this.rebuildDailySummaries(account.id, startDate, endDate);
      this.logger.log(`Rebuilt daily summaries for account ${account.id}`);

      this.eventEmitter.emit('sync.completed', {
        organizationId: account.organizationId,
        cloudAccountId: account.id,
        recordsSynced,
      });

      // Update sync job and account status
      await this.prisma.$transaction([
        this.prisma.syncJob.update({
          where: { id: syncJob.id },
          data: {
            status: SyncStatus.SUCCESS,
            recordsSynced,
            completedAt: new Date(),
          },
        }),
        this.prisma.cloudAccount.update({
          where: { id: account.id },
          data: {
            lastSyncAt: new Date(),
            lastSyncError: null,
            status: 'ACTIVE',
          },
        }),
      ]);

      this.logger.log(`Sync completed successfully for account ${account.id}: ${recordsSynced} records synced`);
      return { recordsSynced };
    } catch (err) {
      const errorMessage = (err as Error).message;
      this.logger.error(`Sync failed for account ${account.id}: ${errorMessage}`);
      this.logger.error(`Error stack: ${(err as Error).stack}`);

      await this.prisma.$transaction([
        this.prisma.syncJob.update({
          where: { id: syncJob.id },
          data: {
            status: SyncStatus.FAILED,
            errorMessage,
            completedAt: new Date(),
          },
        }),
        this.prisma.cloudAccount.update({
          where: { id: account.id },
          data: { lastSyncError: errorMessage, status: 'ERROR' },
        }),
      ]);

      throw err;
    }
  }

  private async upsertCostRecords(
    cloudAccountId: string,
    costData: CostDataPoint[],
  ): Promise<number> {
    if (costData.length === 0) return 0;

    // Use batched transactions to prevent connection pool exhaustion while still being efficient
    const chunkSize = 50;
    let synced = 0;

    for (let i = 0; i < costData.length; i += chunkSize) {
      const chunk = costData.slice(i, i + chunkSize);

      const upserts = chunk.map((point) =>
        this.prisma.costRecord.upsert({
          where: {
            cloudAccountId_date_service_region_resourceId_usageType: {
              cloudAccountId,
              date: point.date,
              service: point.service,
              region: point.region ?? '',
              resourceId: point.resourceId ?? '',
              usageType: point.usageType ?? '',
            },
          },
          update: {
            amount: new Decimal(point.amount),
            currency: point.currency,
            usageQuantity: point.usageQuantity
              ? new Decimal(point.usageQuantity)
              : undefined,
            tags: point.tags ?? undefined,
          },
          create: {
            cloudAccountId,
            date: point.date,
            service: point.service,
            region: point.region ?? '',
            resourceId: point.resourceId ?? '',
            usageType: point.usageType ?? '',
            amount: new Decimal(point.amount),
            currency: point.currency,
            usageQuantity: point.usageQuantity
              ? new Decimal(point.usageQuantity)
              : undefined,
            tags: point.tags ?? undefined,
          },
        }),
      );

      await this.prisma.$transaction(upserts);
      synced += chunk.length;
    }

    return synced;
  }

  private async rebuildDailySummaries(
    cloudAccountId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<void> {
    // 1. Single massive groupBy targeting both date AND service to eliminate O(N) queries
    const records = await this.prisma.costRecord.groupBy({
      by: ['date', 'service'],
      where: {
        cloudAccountId,
        date: { gte: startDate, lte: endDate },
      },
      _sum: { amount: true },
    });

    // 2. Aggregate breakdown mapping in Node.js Memory (O(N) CPU instead of O(N) Net/DB)
    const dailyMap = new Map<string, { totalAmount: Decimal, breakdown: Record<string, number> }>();

    for (const record of records) {
      const dateStr = record.date.toISOString().split('T')[0];
      if (!dailyMap.has(dateStr)) {
        dailyMap.set(dateStr, { totalAmount: new Decimal(0), breakdown: {} });
      }

      const entry = dailyMap.get(dateStr);
      if (entry) {
        const amount = record._sum.amount ?? new Decimal(0);
        entry.totalAmount = entry.totalAmount.add(amount);
        entry.breakdown[record.service] = parseFloat(amount.toString());
      }
    }

    // 3. Upsert summaries to database
    for (const [dateStr, data] of dailyMap.entries()) {
      const date = new Date(dateStr);
      await this.prisma.dailyCostSummary.upsert({
        where: { cloudAccountId_date: { cloudAccountId, date } },
        update: {
          totalAmount: data.totalAmount,
          breakdown: data.breakdown,
          updatedAt: new Date(),
        },
        create: {
          cloudAccountId,
          date,
          totalAmount: data.totalAmount,
          breakdown: data.breakdown,
        },
      });
    }
  }

  private async runSyncJob(job: SyncJobData): Promise<void> {
    await this.syncAccount(
      {
        id: job.cloudAccountId,
        organizationId: job.organizationId,
        provider: job.provider,
      },
      new Date(job.startDate),
      new Date(job.endDate),
    );
  }

  private launchSyncJob(job: SyncJobData): void {
    setImmediate(() => {
      void this.runSyncJob(job).catch((error) => {
        this.logger.error(
          `Background sync failed for account ${job.cloudAccountId}: ${(error as Error).message}`,
          (error as Error).stack,
        );
      });
    });
  }
}
