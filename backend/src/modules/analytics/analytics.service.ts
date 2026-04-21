import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { subDays } from 'date-fns';
import Decimal from 'decimal.js';

const CACHE_TTL = 3600; // 1 hour

@Injectable()
export class AnalyticsService {
  private readonly logger = new Logger(AnalyticsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) { }

  async getCostTrend(
    organizationId: string,
    startDate: Date,
    endDate: Date,
    accountIds?: string[],
  ) {
    // Normalize dates to UTC for consistent cache keys regardless of timezone
    const startDateStr = startDate.toISOString().split('T')[0];
    const endDateStr = endDate.toISOString().split('T')[0];
    const cacheKey = `analytics:trend:${organizationId}:${startDateStr}:${endDateStr}`;
    const cached = await this.redis.getJson(cacheKey);
    // Avoid persisting an empty trend experience for a full cache window.
    if (Array.isArray(cached) && cached.length > 0) return cached;
    if (cached && !Array.isArray(cached)) return cached;

    const accounts = await this.getOrgAccounts(organizationId, accountIds);
    const accountIdList = accounts.map((a) => a.id);

    const summaries = await this.prisma.dailyCostSummary.findMany({
      where: {
        cloudAccountId: { in: accountIdList },
        date: { gte: startDate, lte: endDate },
      },
      orderBy: { date: 'asc' },
    });

    // Aggregate by date across all accounts.
    // Fallback to raw cost records when summaries are missing (e.g., initial sync race).
    const byDate = new Map<string, Decimal>();

    if (summaries.length > 0) {
      for (const s of summaries) {
        const key = s.date.toISOString().split('T')[0]!;
        byDate.set(key, (byDate.get(key) ?? new Decimal(0)).add(s.totalAmount));
      }
    } else {
      const grouped = await this.prisma.costRecord.groupBy({
        by: ['date'],
        where: {
          cloudAccountId: { in: accountIdList },
          date: { gte: startDate, lte: endDate },
        },
        _sum: { amount: true },
        orderBy: { date: 'asc' },
      });

      for (const row of grouped) {
        const key = row.date.toISOString().split('T')[0]!;
        byDate.set(key, row._sum.amount ?? new Decimal(0));
      }
    }

    const trend = Array.from(byDate.entries()).map(([date, amount]) => ({
      date,
      amount: parseFloat(amount.toString()),
    }));

    await this.redis.setJson(cacheKey, trend, CACHE_TTL);
    return trend;
  }

  async getServiceBreakdown(
    organizationId: string,
    startDate: Date,
    endDate: Date,
    accountIds?: string[],
  ) {
    const startDateStr = startDate.toISOString().split('T')[0];
    const endDateStr = endDate.toISOString().split('T')[0];
    const cacheKey = `analytics:breakdown:${organizationId}:${startDateStr}:${endDateStr}`;
    const cached = await this.redis.getJson(cacheKey);
    if (cached) return cached;

    const accounts = await this.getOrgAccounts(organizationId, accountIds);
    const accountIdList = accounts.map((a) => a.id);

    const records = await this.prisma.costRecord.groupBy({
      by: ['service'],
      where: {
        cloudAccountId: { in: accountIdList },
        date: { gte: startDate, lte: endDate },
      },
      _sum: { amount: true },
      orderBy: { _sum: { amount: 'desc' } },
      take: 20,
    });

    const breakdown = records.map((r) => ({
      service: r.service,
      amount: parseFloat((r._sum.amount ?? new Decimal(0)).toString()),
    }));

    await this.redis.setJson(cacheKey, breakdown, CACHE_TTL);
    return breakdown;
  }

  async getDashboardSummary(organizationId: string) {
    const cacheKey = `analytics:dashboard:${organizationId}`;
    const cached = await this.redis.getJson<any>(cacheKey);
    if (cached) return cached;

    const accounts = await this.getOrgAccounts(organizationId);
    const accountIdList = accounts.map((a) => a.id);

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const last30 = subDays(now, 30);
    const prev30Start = subDays(now, 60);

    const [
      currentMonthCost,
      last30Cost,
      prev30Cost,
      topServices,
      accountCount,
      realizedSavingsResult,
    ] = await Promise.all([
      // Current month total
      this.prisma.costRecord.aggregate({
        where: { cloudAccountId: { in: accountIdList }, date: { gte: startOfMonth } },
        _sum: { amount: true },
      }),
      // Last 30 days
      this.prisma.costRecord.aggregate({
        where: { cloudAccountId: { in: accountIdList }, date: { gte: last30 } },
        _sum: { amount: true },
      }),
      // Previous 30 days (for comparison)
      this.prisma.costRecord.aggregate({
        where: {
          cloudAccountId: { in: accountIdList },
          date: { gte: prev30Start, lt: last30 },
        },
        _sum: { amount: true },
      }),
      // Top 5 services
      this.prisma.costRecord.groupBy({
        by: ['service'],
        where: { cloudAccountId: { in: accountIdList }, date: { gte: last30 } },
        _sum: { amount: true },
        orderBy: { _sum: { amount: 'desc' } },
        take: 5,
      }),
      // Active account count
      this.prisma.cloudAccount.count({
        where: { organizationId, isActive: true, status: 'ACTIVE' },
      }),
      // Total Realized Savings (from executed cloud actions)
      this.prisma.cloudAction.aggregate({
        where: {
          cloudAccountId: { in: accountIdList },
          status: 'EXECUTED',
        },
        _sum: { estimatedSavings: true },
      }),
    ]);

    const currentTotal = parseFloat(
      (currentMonthCost._sum.amount ?? new Decimal(0)).toString(),
    );
    const last30Total = parseFloat(
      (last30Cost._sum.amount ?? new Decimal(0)).toString(),
    );
    const prev30Total = parseFloat(
      (prev30Cost._sum.amount ?? new Decimal(0)).toString(),
    );
    const totalRealizedSavings = parseFloat(
      (realizedSavingsResult._sum.estimatedSavings ?? new Decimal(0)).toString(),
    );

    const changePercent =
      prev30Total > 0
        ? ((last30Total - prev30Total) / prev30Total) * 100
        : 0;

    const summary = {
      currentMonthCost: currentTotal,
      last30DaysCost: last30Total,
      previous30DaysCost: prev30Total,
      totalRealizedSavings,
      changePercent: Math.round(changePercent * 100) / 100,
      connectedAccounts: accountCount,
      topServices: topServices.map((s) => ({
        service: s.service,
        amount: parseFloat((s._sum.amount ?? new Decimal(0)).toString()),
      })),
    };

    await this.redis.setJson(cacheKey, summary, 900); // 15 min cache for dashboard
    return summary;
  }

  async getTopMovers(organizationId: string, days = 7) {
    const accounts = await this.getOrgAccounts(organizationId);
    const accountIdList = accounts.map((a) => a.id);

    const endDate = new Date();
    const currentStart = subDays(endDate, days);
    const previousStart = subDays(endDate, days * 2);

    const [current, previous] = await Promise.all([
      this.prisma.costRecord.groupBy({
        by: ['service'],
        where: { cloudAccountId: { in: accountIdList }, date: { gte: currentStart } },
        _sum: { amount: true },
      }),
      this.prisma.costRecord.groupBy({
        by: ['service'],
        where: {
          cloudAccountId: { in: accountIdList },
          date: { gte: previousStart, lt: currentStart },
        },
        _sum: { amount: true },
      }),
    ]);

    const prevMap = new Map<string, number>(
      previous.map((p) => [
        String(p.service),
        parseFloat(((p._sum as { amount?: Decimal }).amount ?? new Decimal(0)).toString()),
      ]),
    );

    return current
      .map((c) => {
        const curr = parseFloat((c._sum.amount ?? new Decimal(0)).toString());
        const prev: number = prevMap.get(c.service) ?? 0;
        const change: number = curr - prev;
        const changePercent: number = prev > 0 ? (change / prev) * 100 : 100;
        return { service: c.service, currentAmount: curr, previousAmount: prev, change, changePercent };
      })
      .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
      .slice(0, 10);
  }

  private async getOrgAccounts(organizationId: string, accountIds?: string[]) {
    return this.prisma.cloudAccount.findMany({
      where: {
        organizationId,
        isActive: true,
        ...(accountIds?.length ? { id: { in: accountIds } } : {}),
      },
      select: { id: true },
    });
  }
}
