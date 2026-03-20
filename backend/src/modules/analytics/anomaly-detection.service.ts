import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { subDays, format } from 'date-fns';
import { AnomalySeverity } from '@flareo/shared';
import Decimal from 'decimal.js';

const Z_SCORE_THRESHOLD = 2.5;
const LOOKBACK_DAYS = 30;

@Injectable()
export class AnomalyDetectionService {
  private readonly logger = new Logger(AnomalyDetectionService.name);

  constructor(private readonly prisma: PrismaService) {}

  async detectAnomalies(cloudAccountId: string): Promise<number> {
    const endDate = new Date();
    const startDate = subDays(endDate, 2); // Check last 2 days
    const lookbackStart = subDays(endDate, LOOKBACK_DAYS);

    // Get historical data grouped by service for baseline
    const historical = await this.prisma.costRecord.groupBy({
      by: ['service', 'date'],
      where: {
        cloudAccountId,
        date: { gte: lookbackStart, lt: startDate },
      },
      _sum: { amount: true },
    });

    // Build baseline stats per service
    const serviceStats = new Map<string, { mean: number; stdDev: number }>();

    const serviceValues = new Map<string, number[]>();
    for (const record of historical) {
      const amount = parseFloat((record._sum.amount ?? new Decimal(0)).toString());
      if (!serviceValues.has(record.service)) {
        serviceValues.set(record.service, []);
      }
      serviceValues.get(record.service)!.push(amount);
    }

    for (const [service, values] of serviceValues) {
      if (values.length < 7) continue; // Need at least 7 data points
      const mean = values.reduce((a, b) => a + b, 0) / values.length;
      const variance = values.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / values.length;
      const stdDev = Math.sqrt(variance);
      serviceStats.set(service, { mean, stdDev });
    }

    // Get recent costs to check for anomalies
    const recent = await this.prisma.costRecord.groupBy({
      by: ['service', 'date', 'region'],
      where: {
        cloudAccountId,
        date: { gte: startDate, lte: endDate },
      },
      _sum: { amount: true },
    });

    let anomaliesDetected = 0;

    for (const record of recent) {
      const stats = serviceStats.get(record.service);
      if (!stats || stats.stdDev === 0) continue;

      const actual = parseFloat((record._sum.amount ?? new Decimal(0)).toString());
      const zScore = (actual - stats.mean) / stats.stdDev;

      if (Math.abs(zScore) < Z_SCORE_THRESHOLD) continue;

      const deviation = ((actual - stats.mean) / stats.mean) * 100;
      const severity = this.getSeverity(Math.abs(zScore));

      // Check if anomaly already exists for this date/service
      const existing = await this.prisma.costAnomaly.findFirst({
        where: {
          cloudAccountId,
          date: record.date,
          service: record.service,
        },
      });

      if (!existing) {
        await this.prisma.costAnomaly.create({
          data: {
            cloudAccountId,
            date: record.date,
            service: record.service,
            region: record.region,
            expectedAmount: new Decimal(stats.mean),
            actualAmount: new Decimal(actual),
            deviation: new Decimal(deviation),
            severity,
            description: `${record.service} spend on ${format(record.date, 'yyyy-MM-dd')} was ${Math.abs(deviation).toFixed(1)}% ${deviation > 0 ? 'above' : 'below'} expected (z-score: ${zScore.toFixed(2)})`,
          },
        });
        anomaliesDetected++;
        this.logger.warn(
          `Anomaly detected: ${record.service} on ${format(record.date, 'yyyy-MM-dd')} | z-score: ${zScore.toFixed(2)} | severity: ${severity}`,
        );
      }
    }

    return anomaliesDetected;
  }

  async getAnomalies(organizationId: string, limit = 50) {
    const accounts = await this.prisma.cloudAccount.findMany({
      where: { organizationId, isActive: true },
      select: { id: true },
    });

    return this.prisma.costAnomaly.findMany({
      where: { cloudAccountId: { in: accounts.map((a) => a.id) } },
      include: {
        cloudAccount: { select: { name: true, provider: true } },
      },
      orderBy: { detectedAt: 'desc' },
      take: limit,
    });
  }

  async acknowledge(id: string, organizationId: string) {
    const accounts = await this.prisma.cloudAccount.findMany({
      where: { organizationId, isActive: true },
      select: { id: true },
    });
    return this.prisma.costAnomaly.update({
      where: { id, cloudAccountId: { in: accounts.map((a) => a.id) } },
      data: { isAcknowledged: true },
    });
  }

  private getSeverity(absZScore: number): AnomalySeverity {
    if (absZScore >= 5) return AnomalySeverity.CRITICAL;
    if (absZScore >= 4) return AnomalySeverity.HIGH;
    if (absZScore >= 3) return AnomalySeverity.MEDIUM;
    return AnomalySeverity.LOW;
  }
}
