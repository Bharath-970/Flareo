import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { subDays, addDays, format } from 'date-fns';
import Decimal from 'decimal.js';

const EWMA_ALPHA = 0.3;
const FORECAST_DAYS = 30;
const LOOKBACK_DAYS = 90;

@Injectable()
export class ForecastingService {
  private readonly logger = new Logger(ForecastingService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getForecast(organizationId: string, accountIds?: string[]) {
    const accounts = await this.prisma.cloudAccount.findMany({
      where: {
        organizationId,
        isActive: true,
        ...(accountIds?.length ? { id: { in: accountIds } } : {}),
      },
      select: { id: true },
    });

    const accountIdList = accounts.map((a) => a.id);
    const endDate = new Date();
    const startDate = subDays(endDate, LOOKBACK_DAYS);

    const summaries = await this.prisma.dailyCostSummary.findMany({
      where: {
        cloudAccountId: { in: accountIdList },
        date: { gte: startDate, lte: endDate },
      },
      orderBy: { date: 'asc' },
    });

    // Aggregate by date
    const byDate = new Map<string, Decimal>();
    for (const s of summaries) {
      const key = format(s.date, 'yyyy-MM-dd');
      byDate.set(key, (byDate.get(key) ?? new Decimal(0)).add(s.totalAmount));
    }

    const historicalValues = Array.from(byDate.values()).map((d) =>
      parseFloat(d.toString()),
    );

    if (historicalValues.length < 7) {
      return { forecast: [], confidence: { lower: [], upper: [] }, message: 'Insufficient data for forecast' };
    }

    // EWMA smoothing
    const smoothed = this.ewma(historicalValues, EWMA_ALPHA);
    const lastSmoothed = smoothed[smoothed.length - 1]!;

    // Calculate standard deviation of residuals for confidence interval
    const residuals = historicalValues.map((v, i) => v - smoothed[i]!);
    const sigma = this.stdDev(residuals);

    // Project forward FORECAST_DAYS days
    const forecast: Array<{ date: string; amount: number }> = [];
    const lower: Array<{ date: string; amount: number }> = [];
    const upper: Array<{ date: string; amount: number }> = [];

    // Trend: use linear regression on last 30 days of smoothed values
    const recentSmoothed = smoothed.slice(-30);
    const trend = this.linearTrend(recentSmoothed);

    for (let i = 1; i <= FORECAST_DAYS; i++) {
      const projectedDate = addDays(endDate, i);
      const projectedAmount = Math.max(0, lastSmoothed + trend * i);

      const confidenceWidth = sigma * 1.5 * Math.sqrt(i);

      forecast.push({ date: format(projectedDate, 'yyyy-MM-dd'), amount: Math.round(projectedAmount * 100) / 100 });
      lower.push({ date: format(projectedDate, 'yyyy-MM-dd'), amount: Math.max(0, Math.round((projectedAmount - confidenceWidth) * 100) / 100) });
      upper.push({ date: format(projectedDate, 'yyyy-MM-dd'), amount: Math.round((projectedAmount + confidenceWidth) * 100) / 100 });
    }

    // Projected monthly total
    const projectedMonthly = forecast.slice(0, 30).reduce((sum, d) => sum + d.amount, 0);

    return {
      historical: Array.from(byDate.entries()).map(([date, amount]) => ({
        date,
        amount: parseFloat(amount.toString()),
      })),
      forecast,
      confidence: { lower, upper },
      projectedMonthlyTotal: Math.round(projectedMonthly * 100) / 100,
    };
  }

  private ewma(values: number[], alpha: number): number[] {
    const result: number[] = [values[0]!];
    for (let i = 1; i < values.length; i++) {
      result.push(alpha * values[i]! + (1 - alpha) * result[i - 1]!);
    }
    return result;
  }

  private stdDev(values: number[]): number {
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / values.length;
    return Math.sqrt(variance);
  }

  private linearTrend(values: number[]): number {
    const n = values.length;
    const xMean = (n - 1) / 2;
    const yMean = values.reduce((a, b) => a + b, 0) / n;
    let num = 0;
    let den = 0;
    for (let i = 0; i < n; i++) {
      num += (i - xMean) * (values[i]! - yMean);
      den += Math.pow(i - xMean, 2);
    }
    return den === 0 ? 0 : num / den;
  }
}
