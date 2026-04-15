import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../../prisma/prisma.service';
import { AnomalyDetectionService } from './anomaly-detection.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CloudActionsService } from '../cloud-actions/cloud-actions.service';
import { getCurrencySymbol } from '../../common/utils/currency.util';
import { NotificationType, AnomalySeverity } from '@flareo/shared';

@Injectable()
export class AnalyticsScheduler {
  private readonly logger = new Logger(AnalyticsScheduler.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly anomalyDetection: AnomalyDetectionService,
    private readonly notifications: NotificationsService,
    private readonly cloudActions: CloudActionsService,
  ) { }

  /** Hourly: detect anomalies across all active accounts, alert + suggest (never auto-execute) */
  @Cron(CronExpression.EVERY_HOUR)
  async runAnomalyDetection(): Promise<void> {
    this.logger.log('Running hourly anomaly detection...');

    const activeAccounts = await this.prisma.cloudAccount.findMany({
      where: { isActive: true, status: 'ACTIVE' },
      select: {
        id: true,
        organizationId: true,
        provider: true,
        name: true,
        organization: { select: { currency: true } },
      },
    });

    let totalAnomalies = 0;

    for (const account of activeAccounts) {
      try {
        const count = await this.anomalyDetection.detectAnomalies(account.id);
        totalAnomalies += count;

        if (count > 0) {
          // Fetch the HIGH/CRITICAL anomalies just detected for this account
          const recentAnomalies = await this.prisma.costAnomaly.findMany({
            where: {
              cloudAccountId: account.id,
              severity: { in: [AnomalySeverity.HIGH, AnomalySeverity.CRITICAL] },
              isAcknowledged: false,
              detectedAt: { gte: new Date(Date.now() - 2 * 60 * 60 * 1000) }, // last 2h
            },
            orderBy: { detectedAt: 'desc' },
            take: 5,
          });

          for (const anomaly of recentAnomalies) {
            await this.handleHighSeverityAnomaly(account.organizationId, account.name, anomaly, account.organization.currency);
          }
        }
      } catch (err) {
        this.logger.error(`Anomaly detection failed for account ${account.id}: ${(err as Error).message}`);
      }
    }

    if (totalAnomalies > 0) {
      this.logger.log(`Anomaly detection complete: ${totalAnomalies} anomalies detected across ${activeAccounts.length} accounts`);
    }
  }

  private async handleHighSeverityAnomaly(
    organizationId: string,
    accountName: string,
    anomaly: { service: string; actualAmount: unknown; expectedAmount: unknown; deviation: unknown; severity: string },
    currency: string,
  ): Promise<void> {
    const actual = parseFloat(String(anomaly.actualAmount));
    const expected = parseFloat(String(anomaly.expectedAmount));
    const deviation = parseFloat(String(anomaly.deviation));
    const dailyExtra = actual - expected;
    const pctOver = Math.round(deviation);

    // Suppress noise: no alerts for non-spikes or tiny monetary deltas.
    if (dailyExtra <= 0 || Math.abs(dailyExtra) < 1 || pctOver <= 0) {
      return;
    }

    const isCritical = anomaly.severity === AnomalySeverity.CRITICAL;
    const prefix = isCritical ? '🔥' : '⚠️';

    const symbol = getCurrencySymbol(currency);

    // 1. In-app notification (bell lights up)
    await this.prisma.notification.create({
      data: {
        organizationId,
        type: NotificationType.ANOMALY_DETECTED,
        title: `${prefix} Cost spike: ${anomaly.service}`,
        body: `${anomaly.service} is spending ${pctOver}% above normal right now (${symbol}${dailyExtra.toFixed(0)}/day extra). We've flagged it — review before it grows.`,
      },
    });

    // 2. Email alert via notifications service
    try {
      const admins = await this.prisma.organizationMember.findMany({
        where: { organizationId, role: 'ADMIN' },
        include: { user: { select: { email: true, firstName: true } } },
      });

      const emails = admins.map((a) => a.user.email);
      if (emails.length > 0) {
        await this.notifications.sendAnomalyAlert(
          emails,
          anomaly.service,
          actual,
          expected,
          parseFloat(String(anomaly.deviation)) * 100,
          currency,
        );
      }
    } catch (err) {
      this.logger.error(`Failed to send anomaly email: ${(err as Error).message}`);
    }
  }
}
