import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { subDays, format } from 'date-fns';
import { AnomalySeverity } from '@flareo/shared';
import Decimal from 'decimal.js';

const DEFAULT_Z_SCORE_THRESHOLD = 2.5;
const LOOKBACK_DAYS = 60; // Increased to get more "Same-Day-of-Week" samples
const MIN_MONETARY_BASELINE = 1; // Ignore tiny spend (e.g., sub-₹1 noise)
const MIN_ABSOLUTE_DELTA = 1; // Require at least ₹1/day delta to flag
const MIN_STD_DEV = 0.01; // Prevent unstable z-scores from near-zero variance

const SERVICE_VOLATILITY_THRESHOLDS: Record<string, number> = {
  'AWS Lambda': 4.0,
  'AWS Data Transfer': 4.0,
  'Cloud Functions': 4.0,
  'S3': 2.0,
  'Cloud Storage': 2.0,
  'RDS': 2.2,
  'Compute Engine': 2.5,
  'EC2': 2.5,
};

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

    // Build baseline stats per service and day-of-week
    // Key: "service:dayOfWeek" (0=Sunday, 6=Saturday)
    const statsMap = new Map<string, { mean: number; stdDev: number }>();
    const serviceDayValues = new Map<string, number[]>();

    for (const record of historical) {
      const dayOfWeek = record.date.getUTCDay();
      const key = `${record.service}:${dayOfWeek}`;
      const amount = parseFloat((record._sum.amount ?? new Decimal(0)).toString());
      
      if (!serviceDayValues.has(key)) {
        serviceDayValues.set(key, []);
      }
      serviceDayValues.get(key)!.push(amount);
    }

    for (const [key, values] of serviceDayValues) {
      if (values.length < 3) continue; // Need at least 3 same-day samples
      const mean = values.reduce((a, b) => a + b, 0) / values.length;
      const variance = values.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / values.length;
      const stdDev = Math.sqrt(variance);
      statsMap.set(key, { mean, stdDev });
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
      const dayOfWeek = record.date.getUTCDay();
      const key = `${record.service}:${dayOfWeek}`;
      const stats = statsMap.get(key);
      
      if (!stats || stats.stdDev === 0) continue;

      const actual = parseFloat((record._sum.amount ?? new Decimal(0)).toString());
      const absoluteDelta = Math.abs(actual - stats.mean);

      // Ignore tiny deltas and near-zero baselines that create noisy percentage spikes.
      if (absoluteDelta < MIN_ABSOLUTE_DELTA) continue;
      if (Math.abs(actual) < MIN_MONETARY_BASELINE && Math.abs(stats.mean) < MIN_MONETARY_BASELINE) continue;

      // This detector is for cost spikes; do not alert on drops.
      if (actual <= stats.mean) continue;

      const effectiveStdDev = Math.max(stats.stdDev, MIN_STD_DEV);
      const zScore = (actual - stats.mean) / effectiveStdDev;

      // Dynamic Thresholding
      const threshold = SERVICE_VOLATILITY_THRESHOLDS[record.service] ?? DEFAULT_Z_SCORE_THRESHOLD;

      if (zScore < threshold) continue;

      const percentBase = Math.max(Math.abs(stats.mean), MIN_MONETARY_BASELINE);
      const deviation = ((actual - stats.mean) / percentBase) * 100;
      const severity = this.getSeverity(zScore, threshold);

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
            description: `${record.service} spend on ${format(record.date, 'yyyy-MM-dd')} was ${Math.abs(deviation).toFixed(1)}% ${deviation > 0 ? 'above' : 'below'} expected for a ${format(record.date, 'EEEE')} (z-score: ${zScore.toFixed(2)})`,
          },
        });
        anomaliesDetected++;
        this.logger.warn(
          `Anomaly detected: ${record.service} on ${format(record.date, 'yyyy-MM-dd')} | z-score: ${zScore.toFixed(2)} | threshold: ${threshold} | severity: ${severity}`,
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
      where: {
        cloudAccountId: { in: accounts.map((a) => a.id) },
        OR: [
          { actualAmount: { gte: new Decimal(MIN_MONETARY_BASELINE) } },
          { expectedAmount: { gte: new Decimal(MIN_MONETARY_BASELINE) } },
        ],
      },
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

  private getSeverity(absZScore: number, threshold: number): AnomalySeverity {
    const ratio = absZScore / threshold;
    if (ratio >= 2.0) return AnomalySeverity.CRITICAL;
    if (ratio >= 1.6) return AnomalySeverity.HIGH;
    if (ratio >= 1.2) return AnomalySeverity.MEDIUM;
    return AnomalySeverity.LOW;
  }
}
