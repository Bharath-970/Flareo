import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../../prisma/prisma.service';
import { RecommendationStatus, RecommendationType } from '@flareo/shared';
import { subDays } from 'date-fns';
import Decimal from 'decimal.js';

@Injectable()
export class RecommendationsService {
  private readonly logger = new Logger(RecommendationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
  ) { }

  @OnEvent('sync.completed')
  async handleSyncCompleted(payload: { cloudAccountId: string }): Promise<void> {
    this.logger.log(`Sync completed for account ${payload.cloudAccountId}. Triggering recommendation renewal...`);
    await this.generateRecommendations(payload.cloudAccountId);
    await this.cleanupStaleRecommendations(payload.cloudAccountId);
  }

  async generateRecommendations(cloudAccountId: string): Promise<number> {
    let generated = 0;

    // Engine 1: Idle Resources (services with near-zero usage in last 7 days)
    generated += await this.detectIdleResources(cloudAccountId);

    // Engine 2: Reserved Instance Opportunities (consistent high spend on on-demand)
    generated += await this.detectReservedInstanceOpportunities(cloudAccountId);

    // Engine 3: Rightsizing (services with high variance suggesting over-provisioning)
    generated += await this.detectRightsizingOpportunities(cloudAccountId);

    this.logger.log(
      `Generated ${generated} recommendations for account ${cloudAccountId}`,
    );
    return generated;
  }

  async findAll(organizationId: string, status?: RecommendationStatus) {
    const accounts = await this.prisma.cloudAccount.findMany({
      where: { organizationId, isActive: true },
      select: { id: true },
    });

    return this.prisma.recommendation.findMany({
      where: {
        cloudAccountId: { in: accounts.map((a) => a.id) },
        ...(status ? { status } : { status: { in: [RecommendationStatus.OPEN, RecommendationStatus.IN_PROGRESS] } }),
      },
      include: {
        cloudAccount: { select: { name: true, provider: true } },
      },
      orderBy: [
        { estimatedMonthlySavings: 'desc' },
        { priority: 'desc' },
      ],
    });
  }

  async updateStatus(
    id: string,
    organizationId: string,
    status: RecommendationStatus,
    userId: string,
  ) {
    const rec = await this.prisma.recommendation.findFirst({
      where: {
        id,
        cloudAccount: { organizationId },
      },
    });

    if (!rec) throw new NotFoundException('Recommendation not found');

    return this.prisma.recommendation.update({
      where: { id },
      data: {
        status,
        appliedAt: status === RecommendationStatus.APPLIED ? new Date() : undefined,
        dismissedAt: status === RecommendationStatus.DISMISSED ? new Date() : undefined,
        dismissedBy: status === RecommendationStatus.DISMISSED ? userId : undefined,
      },
    });
  }

  async getTotalSavingsOpportunity(organizationId: string): Promise<number> {
    const accounts = await this.prisma.cloudAccount.findMany({
      where: { organizationId, isActive: true },
      select: { id: true },
    });

    const result = await this.prisma.recommendation.aggregate({
      where: {
        cloudAccountId: { in: accounts.map((a) => a.id) },
        status: RecommendationStatus.OPEN,
      },
      _sum: { estimatedMonthlySavings: true },
    });

    return parseFloat((result._sum.estimatedMonthlySavings ?? new Decimal(0)).toString());
  }

  private async detectIdleResources(cloudAccountId: string): Promise<number> {
    const account = await this.prisma.cloudAccount.findUnique({
      where: { id: cloudAccountId },
      select: { provider: true },
    });
    if (!account) return 0;

    const recentRecords = await this.prisma.costRecord.groupBy({
      by: ['service', 'resourceId', 'region'],
      where: {
        cloudAccountId,
        date: { gte: subDays(new Date(), 7) },
        resourceId: { not: null },
      },
      _sum: { amount: true },
      _avg: { amount: true },
      orderBy: { _avg: { amount: 'asc' } },
      take: 1000,
    });

    const resourceIds = recentRecords.map((r) => r.resourceId).filter(Boolean) as string[];
    if (resourceIds.length === 0) return 0;

    const existingRecs = await this.prisma.recommendation.findMany({
      where: {
        cloudAccountId,
        resourceId: { in: resourceIds },
        type: RecommendationType.IDLE_RESOURCE,
        status: { in: [RecommendationStatus.OPEN, RecommendationStatus.DISMISSED] },
      },
      select: { resourceId: true, status: true, dismissedAt: true },
    });

    const openRecs = new Set(existingRecs.filter((r) => r.status === RecommendationStatus.OPEN).map((r) => r.resourceId));
    const recentlyDismissedRecs = new Set(
      existingRecs
        .filter((r) => r.status === RecommendationStatus.DISMISSED && r.dismissedAt && r.dismissedAt >= subDays(new Date(), 14))
        .map((r) => r.resourceId),
    );

    let count = 0;
    for (const record of recentRecords) {
      const dailyAvg = parseFloat((record._avg.amount ?? new Decimal(0)).toString());
      if (dailyAvg < 0.01 && dailyAvg > 0) {
        if (!record.resourceId) continue;
        // Very low spend — potentially idle
        // Zombie Prevention: Skip if already dismissed in last 14 days
        if (recentlyDismissedRecs.has(record.resourceId)) {
          this.logger.debug(`Skipping zombie recommendation for recently dismissed resource ${record.resourceId}`);
          continue;
        }

        if (!openRecs.has(record.resourceId)) {
          const monthlySavings = dailyAvg * 30;
          const metadata: Record<string, any> = { region: record.region };

          if (account.provider === 'GCP') {
            metadata.zone = record.region; // GCP cost data often puts zone in the region field
          }
          if (account.provider === 'AZURE' && record.resourceId) {
            const rgMatch = record.resourceId.match(/\/resourceGroups\/([^\/]+)\//i);
            if (rgMatch?.[1]) {
              metadata.resourceGroup = rgMatch[1];
            }
          }

          const recommendation = await this.prisma.recommendation.create({
            data: {
              cloudAccountId,
              type: RecommendationType.IDLE_RESOURCE,
              title: `Idle resource detected: ${record.service}`,
              description: `Resource ${record.resourceId ?? 'unknown'} in ${record.service} has minimal usage (avg $${dailyAvg.toFixed(4)}/day). Consider terminating or pausing it.`,
              resourceId: record.resourceId,
              resourceType: record.service,
              region: record.region, // Use structured region field
              estimatedMonthlySavings: new Decimal(monthlySavings),
              effort: 'LOW',
              priority: 2,
              metadata,
            },
          });
          this.eventEmitter.emit('recommendation.idle.created', { recommendation });
          count++;
        }
      }
    }
    return count;
  }

  private async detectReservedInstanceOpportunities(cloudAccountId: string): Promise<number> {
    // Services with consistent spend > $100/month for 3+ months → Reserved Instance opportunity
    const threeMonthsAgo = subDays(new Date(), 90);
    const serviceConsistency = await this.prisma.costRecord.groupBy({
      by: ['service'],
      where: { cloudAccountId, date: { gte: threeMonthsAgo } },
      _sum: { amount: true },
      _count: { date: true },
    });

    const services = serviceConsistency.map((s) => s.service);
    if (services.length === 0) return 0;

    const existingRecs = await this.prisma.recommendation.findMany({
      where: {
        cloudAccountId,
        type: RecommendationType.RESERVED_INSTANCE,
        resourceType: { in: services },
        status: RecommendationStatus.OPEN,
      },
      select: { resourceType: true },
    });

    const openRecs = new Set(existingRecs.map((r) => r.resourceType));

    let count = 0;
    for (const service of serviceConsistency) {
      const total = parseFloat((service._sum.amount ?? new Decimal(0)).toString());
      const monthlyAvg = total / 3;
      if (monthlyAvg < 100) continue;

      if (!openRecs.has(service.service)) {
        const estimatedSavings = monthlyAvg * 0.3; // Typically 30-40% savings
        await this.prisma.recommendation.create({
          data: {
            cloudAccountId,
            type: RecommendationType.RESERVED_INSTANCE,
            title: `Reserved Instance opportunity: ${service.service}`,
            description: `${service.service} has consistent spend of ~$${monthlyAvg.toFixed(2)}/month over 3 months. Purchasing reserved capacity could save up to 30%.`,
            resourceType: service.service,
            estimatedMonthlySavings: new Decimal(estimatedSavings),
            effort: 'MEDIUM',
            priority: 3,
          },
        });
        count++;
      }
    }
    return count;
  }

  private async detectRightsizingOpportunities(cloudAccountId: string): Promise<number> {
    // High variance in spend suggests over-provisioned resources
    const records = await this.prisma.costRecord.groupBy({
      by: ['service', 'resourceType', 'region'],
      where: { cloudAccountId, date: { gte: subDays(new Date(), 30) } },
      _sum: { amount: true },
      _avg: { amount: true },
      _max: { amount: true },
    });

    const resourceTypes = records.map((r) => r.resourceType).filter(Boolean) as string[];
    if (resourceTypes.length === 0) return 0;

    const existingRecs = await this.prisma.recommendation.findMany({
      where: {
        cloudAccountId,
        type: RecommendationType.RIGHTSIZING,
        resourceType: { in: resourceTypes },
        status: { in: [RecommendationStatus.OPEN, RecommendationStatus.DISMISSED] },
      },
      select: { resourceType: true, status: true, dismissedAt: true },
    });

    const openRecs = new Set(existingRecs.filter((r) => r.status === RecommendationStatus.OPEN).map((r) => r.resourceType));
    const recentlyDismissedRecs = new Set(
      existingRecs
        .filter((r) => r.status === RecommendationStatus.DISMISSED && r.dismissedAt && r.dismissedAt >= subDays(new Date(), 14))
        .map((r) => r.resourceType),
    );

    let count = 0;
    for (const record of records) {
      const avg = parseFloat((record._avg.amount ?? new Decimal(0)).toString());
      const max = parseFloat((record._max.amount ?? new Decimal(0)).toString());
      if (avg < 1 || max === 0) continue;

      const peakRatio = max / avg;
      if (peakRatio > 5) {
        if (!record.resourceType) continue;

        // Peak is 5x average — very spiky, possible over-provisioning
        // Zombie Prevention: Skip if already dismissed in last 14 days
        if (recentlyDismissedRecs.has(record.resourceType)) continue;

        if (!openRecs.has(record.resourceType)) {
          const monthlySavings = avg * 30 * 0.2; // Conservative 20% savings estimate
          await this.prisma.recommendation.create({
            data: {
              cloudAccountId,
              type: RecommendationType.RIGHTSIZING,
              title: `Rightsizing opportunity: ${record.service}`,
              description: `${record.service} (${record.resourceType ?? 'N/A'}) shows peak-to-average ratio of ${peakRatio.toFixed(1)}x, suggesting over-provisioning. Review and downsize.`,
              resourceType: record.resourceType,
              estimatedMonthlySavings: new Decimal(monthlySavings),
              effort: 'HIGH',
              priority: 1,
              metadata: {
                region: record.region,
                resourceType: record.resourceType,
              },
            },
          });
          count++;
        }
      }
    }
    return count;
  }

  /**
   * Retires recommendations for resources that are no longer being detected in syncs.
   */
  private async cleanupStaleRecommendations(cloudAccountId: string) {
    const activeResources = await this.prisma.costRecord.findMany({
      where: {
        cloudAccountId,
        date: { gte: subDays(new Date(), 3) }, // Last 3 days
        resourceId: { not: null },
      },
      select: { resourceId: true },
      distinct: ['resourceId'],
    });

    const activeIds = activeResources.map((r) => r.resourceId as string);

    const result = await this.prisma.recommendation.updateMany({
      where: {
        cloudAccountId,
        status: RecommendationStatus.OPEN,
        resourceId: { notIn: activeIds, not: null },
        type: { in: [RecommendationType.IDLE_RESOURCE, RecommendationType.RIGHTSIZING] },
      },
      data: {
        status: RecommendationStatus.DISMISSED,
        dismissedAt: new Date(),
      },
    });

    if (result.count > 0) {
      this.logger.log(`Retired ${result.count} stale recommendations for account ${cloudAccountId}`);
    }
  }
}
