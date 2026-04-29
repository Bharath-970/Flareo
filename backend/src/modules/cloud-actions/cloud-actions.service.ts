import { Injectable, Logger, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { AuditLogService } from '../../common/services/audit-log.service';
import { OnEvent } from '@nestjs/event-emitter';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { CloudActionStatus, CloudActionType, CloudProvider, NotificationType } from '@flareo/shared';
import Decimal from 'decimal.js';
import { addDays, addHours } from 'date-fns';
import { Recommendation } from '@prisma/client';
import { CloudAccountsService } from '../cloud-accounts/cloud-accounts.service';
import { AwsActionsProvider } from './providers/aws-actions.provider';
import { GcpActionsProvider } from './providers/gcp-actions.provider';
import { AzureActionsProvider } from './providers/azure-actions.provider';
import { DoActionsProvider } from './providers/do-actions.provider';

// ── Verdict & Severity types ────────────────────────────────────────────────
type Verdict = 'SAFE' | 'REVIEW' | 'INVESTIGATE' | 'UNKNOWN';
type Severity = 'CRITICAL' | 'HIGH' | 'LOW';

interface EvidenceData {
  idleDays?: number;
  avgCpuPercent?: number;
  lastActivityAt?: string;
  estimatedWasteMonthly?: number;
  dailyWasteRate?: number;
  hasTraffic?: boolean;
  recentDeployment?: boolean;
  anomalyDetected?: boolean;
  resourceNameFlags?: string[];
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
};

function getCurrencySymbol(code: string): string {
  return CURRENCY_SYMBOLS[code] || code;
}

// Keywords that suggest a resource might be critical even when idle
const CRITICAL_NAME_PATTERNS = ['backup', 'fallback', 'dr', 'disaster', 'cron', 'batch', 'standby', 'replica', 'failover', 'secondary'];

export interface ActionJobData {
  actionId: string;
  isRollback?: boolean;
}

@Injectable()
export class CloudActionsService {
  private readonly logger = new Logger(CloudActionsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly eventEmitter: EventEmitter2,
    private readonly auditLog: AuditLogService,
    private readonly cloudAccountsService: CloudAccountsService,
    private readonly awsActions: AwsActionsProvider,
    private readonly gcpActions: GcpActionsProvider,
    private readonly azureActions: AzureActionsProvider,
    private readonly doActions: DoActionsProvider,
  ) { }

  // ── Event listener ──────────────────────────────────────────────────────────
  @OnEvent('recommendation.idle.created')
  async handleIdleRecommendation(payload: { recommendation: Recommendation }): Promise<void> {
    await this.createPendingActionsForRecommendation(payload.recommendation);
  }

  async createPendingActionsForRecommendation(rec: Recommendation): Promise<void> {
    if (!rec.resourceId) return;

    const account = await this.prisma.cloudAccount.findUnique({
      where: { id: rec.cloudAccountId },
      select: { organizationId: true, provider: true },
    });
    if (!account) return;

    const actionType = this.mapToActionType(rec, account.provider as CloudProvider);
    if (!actionType) return;

    // Skip if action already pending/approved for this resource
    const existing = await this.prisma.cloudAction.findFirst({
      where: {
        cloudAccountId: rec.cloudAccountId,
        resourceId: rec.resourceId,
        status: { in: [CloudActionStatus.PENDING, CloudActionStatus.APPROVED, CloudActionStatus.EXECUTING] },
      },
    });
    if (existing) return;

    // Rail 1: Check if this resource is protected
    const isProtected = await this.isProtectedResource(account.organizationId, rec.resourceId);
    if (isProtected) {
      this.logger.log(`Skipping action for protected resource ${rec.resourceId}`);
      return;
    }

    const isIrreversible = [
      CloudActionType.DELETE_EBS_VOLUME,
      CloudActionType.DELETE_GCS_DISK,
      CloudActionType.DELETE_S3_BUCKET,
      CloudActionType.RELEASE_ELASTIC_IP,
    ].includes(actionType);
    const estimatedMonthly = parseFloat(rec.estimatedMonthlySavings.toString());
    const dailyRate = estimatedMonthly / 30;

    // Build evidence from recommendation metadata
    const meta = (rec.metadata as Record<string, unknown> | null) ?? {};
    const evidence: EvidenceData = {
      idleDays: (meta['idleDays'] as number) ?? undefined,
      avgCpuPercent: (meta['avgCpuPercent'] as number) ?? undefined,
      lastActivityAt: (meta['lastActivityAt'] as string) ?? undefined,
      estimatedWasteMonthly: estimatedMonthly,
      dailyWasteRate: dailyRate,
      hasTraffic: (meta['hasTraffic'] as boolean) ?? false,
      recentDeployment: (meta['recentDeployment'] as boolean) ?? false,
      anomalyDetected: (meta['anomalyDetected'] as boolean) ?? false,
    };

    const nameFlags = this.detectCriticalNameFlags(rec.resourceId, rec.resourceType ?? '', rec.title);
    if (nameFlags.length > 0) evidence.resourceNameFlags = nameFlags;

    const confidenceScore = this.calculateConfidenceScore(evidence, isIrreversible);
    const verdict = this.generateVerdict(evidence, confidenceScore, nameFlags);
    const severity = this.computeSeverity(evidence);
    const reason = this.generateReason(rec, evidence);

    const action = await this.prisma.cloudAction.create({
      data: {
        cloudAccountId: rec.cloudAccountId,
        recommendationId: rec.id,
        type: actionType,
        resourceId: rec.resourceId,
        resourceType: rec.resourceType ?? rec.title,
        region: rec.region ?? undefined,
        isIrreversible,
        estimatedSavings: rec.estimatedMonthlySavings,
        reason,
        evidence: evidence as object,
        confidenceScore,
        verdict,
        severity,
      },
    });

    // Ensure we have access to currency
    const org = await this.prisma.organization.findUnique({
      where: { id: account.organizationId },
      select: { currency: true },
    });
    const symbol = getCurrencySymbol(org?.currency ?? 'USD');
    const dailyStr = `${symbol}${dailyRate.toFixed(0)}/day`;
    const severityPrefix = severity === 'CRITICAL' ? '🔥 ' : severity === 'HIGH' ? '⚠️ ' : '';
    await this.createInAppNotification(
      account.organizationId,
      NotificationType.CLOUD_ACTION_PENDING,
      `${severityPrefix}${rec.title}`,
      `Losing ${dailyStr} right now. Review and fix in Actions.`,
      action.id,
    );

    this.eventEmitter.emit('action.created', {
      organizationId: account.organizationId,
      actionId: action.id,
      type: actionType,
      severity,
      resourceId: rec.resourceId,
    });

    this.logger.log(`Created ${severity} ${verdict} ${actionType} action for ${rec.resourceId} (score: ${confidenceScore})`);
  }

  // ── Queries ─────────────────────────────────────────────────────────────────

  async findAll(organizationId: string, status?: CloudActionStatus) {
    const accounts = await this.prisma.cloudAccount.findMany({
      where: { organizationId, isActive: true },
      select: { id: true },
    });

    return this.prisma.cloudAction.findMany({
      where: {
        cloudAccountId: { in: accounts.map((a) => a.id) },
        ...(status
          ? { status }
          : { status: { in: [CloudActionStatus.PENDING, CloudActionStatus.APPROVED, CloudActionStatus.EXECUTING, CloudActionStatus.EXECUTED, CloudActionStatus.FAILED] } }),
      },
      include: {
        cloudAccount: { select: { name: true, provider: true, permissionLevel: true } },
        recommendation: { select: { title: true, description: true } },
      },
      orderBy: [
        // Sort: CRITICAL first, then HIGH, then LOW
        { severity: 'asc' }, // 'CRITICAL' < 'HIGH' < 'LOW' alphabetically — reverse in frontend
        { createdAt: 'desc' },
      ],
    });
  }

  async getStats(organizationId: string) {
    const cacheKey = `actions-stats:${organizationId}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const accounts = await this.prisma.cloudAccount.findMany({
      where: { organizationId, isActive: true },
      select: { id: true },
    });
    const ids = accounts.map((a) => a.id);

    const [pending, executed, savingsResult, criticalCount, criticalSavingsResult, scheduledCount] = await Promise.all([
      this.prisma.cloudAction.count({ where: { cloudAccountId: { in: ids }, status: CloudActionStatus.PENDING } }),
      this.prisma.cloudAction.count({ where: { cloudAccountId: { in: ids }, status: CloudActionStatus.EXECUTED } }),
      this.prisma.cloudAction.aggregate({
        where: { cloudAccountId: { in: ids }, status: CloudActionStatus.EXECUTED },
        _sum: { estimatedSavings: true },
      }),
      this.prisma.cloudAction.count({ where: { cloudAccountId: { in: ids }, status: CloudActionStatus.PENDING, severity: 'CRITICAL' } }),
      this.prisma.cloudAction.aggregate({
        where: { cloudAccountId: { in: ids }, status: CloudActionStatus.PENDING, severity: 'CRITICAL' },
        _sum: { estimatedSavings: true },
      }),
      this.prisma.cloudAction.count({ where: { cloudAccountId: { in: ids }, scheduledExecuteAt: { not: null }, status: CloudActionStatus.APPROVED } }),
    ]);

    const criticalDailyWaste = parseFloat((criticalSavingsResult._sum.estimatedSavings ?? new Decimal(0)).toString()) / 30;

    const result = {
      pending,
      executed,
      totalSavingsRealized: parseFloat((savingsResult._sum.estimatedSavings ?? new Decimal(0)).toString()),
      criticalCount,
      criticalDailyWaste: Math.round(criticalDailyWaste),
      scheduledCount,
    };

    await this.redis.set(cacheKey, JSON.stringify(result), 300); // 5 min cache
    return result;
  }

  private async clearStatsCache(orgId: string) {
    if (orgId) await this.redis.del(`actions-stats:${orgId}`);
  }

  // ── Actions ─────────────────────────────────────────────────────────────────

  async approve(id: string, organizationId: string, userId: string): Promise<void> {
    const action = await this.findAndVerifyOwnership(id, organizationId);
    const account = await this.prisma.cloudAccount.findUnique({
      where: { id: action.cloudAccountId },
      select: { permissionLevel: true },
    });

    if (account?.permissionLevel !== 'READ_WRITE') {
      throw new ForbiddenException(
        'Cloud account is in READ_ONLY mode. Please upgrade connection permissions to execute actions.',
      );
    }

    // Status Guard: Prevent duplicate approvals or re-approving executing actions
    if (action.status !== CloudActionStatus.PENDING && action.status !== CloudActionStatus.SNOOZED) {
      this.logger.warn(`Rejecting approval for action ${id}: current status is ${action.status}`);
      throw new BadRequestException(`Action cannot be approved because it is already ${action.status.toLowerCase()}`);
    }

    // Atomic Update
    await this.prisma.cloudAction.update({
      where: { id },
      data: {
        status: CloudActionStatus.APPROVED,
        approvedBy: userId,
        approvedAt: new Date(),
      },
    });

    this.launchActionExecution({ actionId: id });

    await this.clearStatsCache(organizationId);

    await this.auditLog.log({
      organizationId,
      userId,
      action: 'cloud_action.approve',
      resourceType: 'CloudAction',
      resourceId: id,
    });

    this.logger.log(`Action ${id} approved by ${userId} and dispatched for execution`);
  }

  async executeFromRecommendation(recommendationId: string, organizationId: string, userId: string): Promise<void> {
    const rec = await this.prisma.recommendation.findFirst({
      where: { id: recommendationId, cloudAccount: { organizationId } },
      include: { cloudAccount: true },
    });

    if (!rec) throw new NotFoundException('Recommendation not found');
    if (!rec.resourceId) throw new BadRequestException('Recommendation has no associated resource ID');

    // Reuse existing mapping logic to create a pending action
    await this.createPendingActionsForRecommendation(rec as any);

    // Find the newly created (or already existing) action
    const action = await this.prisma.cloudAction.findFirst({
      where: { recommendationId, status: CloudActionStatus.PENDING },
    });

    if (!action) {
      throw new Error('Failed to create or find a pending action for this recommendation');
    }

    // Approve it immediately
    await this.approve(action.id, organizationId, userId);
  }

  async ignore(id: string, organizationId: string): Promise<void> {
    await this.findAndVerifyOwnership(id, organizationId);
    await this.prisma.cloudAction.update({ where: { id }, data: { status: CloudActionStatus.IGNORED } });
    await this.clearStatsCache(organizationId);
  }

  async snooze(id: string, organizationId: string, days: number): Promise<void> {
    await this.findAndVerifyOwnership(id, organizationId);
    await this.prisma.cloudAction.update({
      where: { id },
      data: { status: CloudActionStatus.SNOOZED, snoozedUntil: addDays(new Date(), days) },
    });
    await this.clearStatsCache(organizationId);
  }

  async rollback(id: string, organizationId: string, userId: string): Promise<void> {
    const action = await this.findAndVerifyOwnership(id, organizationId);

    if (action.status !== CloudActionStatus.EXECUTED) {
      throw new BadRequestException('Only executed actions can be rolled back');
    }
    if (!action.rollbackAvailable) {
      throw new BadRequestException('This action is not reversible or the rollback window has expired');
    }
    if (action.rollbackExpiresAt && action.rollbackExpiresAt < new Date()) {
      throw new BadRequestException('Rollback window has expired (24 hours)');
    }

    await this.prisma.cloudAction.update({
      where: { id },
      data: {
        rollbackAvailable: false,
        rolledBackAt: new Date(),
        rolledBackBy: userId,
      },
    });

    this.launchActionExecution({ actionId: id, isRollback: true });

    await this.clearStatsCache(organizationId);

    await this.auditLog.log({
      organizationId,
      userId,
      action: 'cloud_action.rollback',
      resourceType: 'CloudAction',
      resourceId: id,
    });

    this.logger.log(`Rollback dispatched for action ${id} by ${userId}`);
  }

  async markExecuted(id: string): Promise<void> {
    const action = await this.prisma.cloudAction.findUnique({
      where: { id },
      select: { isIrreversible: true, estimatedSavings: true, cloudAccount: { select: { organizationId: true } } },
    });

    const rollbackData = action && !action.isIrreversible
      ? { rollbackAvailable: true, rollbackExpiresAt: addHours(new Date(), 24) }
      : {};

    await this.prisma.cloudAction.update({
      where: { id },
      data: { status: CloudActionStatus.EXECUTED, executedAt: new Date(), ...rollbackData },
    });

    // Increment org executed actions count for trust plateau tracking
    if (action?.cloudAccount?.organizationId) {
      await this.prisma.organization.update({
        where: { id: action.cloudAccount.organizationId },
        data: { executedActionsCount: { increment: 1 } },
      });
      await this.clearStatsCache(action.cloudAccount.organizationId);

      this.eventEmitter.emit('action.executed', {
        organizationId: action.cloudAccount.organizationId,
        actionId: id,
        savingsMonthly: parseFloat((action.estimatedSavings ?? new Decimal(0)).toString()),
      });
    }
  }

  async markFailed(id: string, error: string): Promise<void> {
    const action = await this.prisma.cloudAction.update({
      where: { id },
      data: { status: CloudActionStatus.FAILED, errorMessage: error },
      select: { cloudAccount: { select: { organizationId: true } } },
    });

    if (action.cloudAccount?.organizationId) {
      this.eventEmitter.emit('action.failed', {
        organizationId: action.cloudAccount.organizationId,
        actionId: id,
        error,
      });
    }
  }

  async unSnoozeExpired(): Promise<void> {
    const result = await this.prisma.cloudAction.updateMany({
      where: { status: CloudActionStatus.SNOOZED, snoozedUntil: { lte: new Date() } },
      data: { status: CloudActionStatus.PENDING, snoozedUntil: null },
    });
    if (result.count > 0) this.logger.log(`Un-snoozed ${result.count} expired actions`);
  }

  async expireRollbacks(): Promise<void> {
    const result = await this.prisma.cloudAction.updateMany({
      where: { rollbackAvailable: true, rollbackExpiresAt: { lte: new Date() } },
      data: { rollbackAvailable: false },
    });
    if (result.count > 0) this.logger.log(`Expired rollback window for ${result.count} actions`);
  }

  async dispatchScheduledActions(): Promise<void> {
    const now = new Date();
    const due = await this.prisma.cloudAction.findMany({
      where: {
        status: CloudActionStatus.APPROVED,
        scheduledExecuteAt: { lte: now },
      },
      select: { id: true, scheduledExecuteAt: true },
    });

    if (due.length === 0) return;

    for (const action of due) {
      const claimed = await this.prisma.cloudAction.updateMany({
        where: {
          id: action.id,
          status: CloudActionStatus.APPROVED,
          scheduledExecuteAt: { lte: now },
        },
        data: { scheduledExecuteAt: null },
      });

      if (claimed.count === 0) {
        continue;
      }

      this.launchActionExecution({ actionId: action.id });
      this.logger.log(`Dispatched scheduled action ${action.id}`);
    }
  }

  async dispatchApprovedActions(limit = 20): Promise<void> {
    const approved = await this.prisma.cloudAction.findMany({
      where: {
        status: CloudActionStatus.APPROVED,
        scheduledExecuteAt: null,
      },
      select: { id: true },
      orderBy: { approvedAt: 'asc' },
      take: limit,
    });

    for (const action of approved) {
      this.launchActionExecution({ actionId: action.id });
    }
  }

  async scheduleAction(id: string, organizationId: string, scheduledAt: Date, userId: string): Promise<void> {
    const action = await this.findAndVerifyOwnership(id, organizationId);
    if (action.status !== CloudActionStatus.PENDING && action.status !== CloudActionStatus.SNOOZED) {
      throw new Error('Action is not in a pending state');
    }
    await this.prisma.cloudAction.update({
      where: { id },
      data: {
        status: CloudActionStatus.APPROVED,
        scheduledExecuteAt: scheduledAt,
        approvedBy: userId,
        approvedAt: new Date(),
      },
    });
    this.logger.log(`Action ${id} scheduled for ${scheduledAt.toISOString()} by ${userId}`);
  }

  async runAutopilot(organizationId: string): Promise<number> {
    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: { autoApproveMode: true, executedActionsCount: true, autopilotPausedAt: true },
    });
    if (!org || org.autoApproveMode === 'DISABLED' || org.autopilotPausedAt) {
      if (org?.autopilotPausedAt) {
        this.logger.log(`Autopilot skipped for org ${organizationId}: Autopilot is currently PAUSED.`);
      }
      return 0;
    }

    // Trust plateau: autopilot only activates after 3 manually-confirmed actions
    if ((org.executedActionsCount ?? 0) < 3) {
      this.logger.log(`Autopilot skipped for org ${organizationId}: Trust plateau not reached (${org.executedActionsCount}/3 actions).`);
      return 0;
    }

    const lockKey = `autopilot:limit:${organizationId}:${new Date().toISOString().split('T')[0]}`;
    const currentCountStr = await this.redis.get(lockKey);
    const currentCount = currentCountStr ? parseInt(currentCountStr, 10) : 0;
    const DAILY_LIMIT = 10;

    if (currentCount >= DAILY_LIMIT) {
      this.logger.warn(`Autopilot daily limit (${DAILY_LIMIT}) reached for org ${organizationId}`);
      return 0;
    }
    
    const remaining = DAILY_LIMIT - currentCount;

    const accounts = await this.prisma.cloudAccount.findMany({
      where: { organizationId, isActive: true },
      select: { id: true },
    });

    const candidates = await this.prisma.cloudAction.findMany({
      where: {
        cloudAccountId: { in: accounts.map((a) => a.id) },
        status: CloudActionStatus.PENDING,
        verdict: 'SAFE',
        isIrreversible: false,
      },
      select: { id: true, cloudAccountId: true },
      take: remaining,
    });

    let count = 0;
    for (const action of candidates) {
      await this.prisma.cloudAction.update({
        where: { id: action.id },
        data: { status: CloudActionStatus.APPROVED, approvedBy: null, approvedAt: new Date() },
      });
      this.launchActionExecution({ actionId: action.id });

      // Increment autopilot daily counter
      const newCount = await this.redis.incr(lockKey);
      if (newCount === 1) {
        await this.redis.expire(lockKey, 86400);
      }

      count++;
    }

    if (count > 0) {
      this.logger.log(`Autopilot dispatched ${count} SAFE reversible actions for org ${organizationId} (${currentCount}/${DAILY_LIMIT} already used today)`);
    }
    return count;
  }

  async findById(id: string) {
    const action = await this.prisma.cloudAction.findUnique({
      where: { id },
      include: {
        cloudAccount: {
          select: {
            provider: true,
            organizationId: true,
            permissionLevel: true,
            organization: {
              select: {
                currency: true,
                autoApproveMode: true,
                autopilotPausedAt: true,
              },
            },
          },
        },
      },
    });
    if (!action) throw new NotFoundException('Action not found');
    return action;
  }

  async createInAppNotification(
    organizationId: string,
    type: NotificationType,
    title: string,
    body: string,
    cloudActionId: string | undefined,
  ): Promise<void> {
    await this.prisma.notification.create({
      data: { organizationId, type, title, body, ...(cloudActionId ? { cloudActionId } : {}) },
    });
  }

  // ── Protected Resources ─────────────────────────────────────────────────────

  async isProtectedResource(organizationId: string, resourceId: string): Promise<boolean> {
    const protected_ = await this.prisma.protectedResource.findUnique({
      where: { organizationId_resourceId: { organizationId, resourceId } },
    });
    return protected_ !== null;
  }

  async addProtectedResource(
    organizationId: string,
    resourceId: string,
    cloudProvider: string,
    label: string | undefined,
    userId: string,
  ) {
    const result = await this.prisma.protectedResource.upsert({
      where: { organizationId_resourceId: { organizationId, resourceId } },
      create: { organizationId, resourceId, cloudProvider, label, protectedBy: userId },
      update: { label, protectedBy: userId },
    });

    await this.auditLog.log({
      organizationId,
      userId,
      action: 'resource_protection.add',
      resourceType: 'ProtectedResource',
      resourceId: resourceId,
      metadata: { cloudProvider, label },
    });

    return result;
  }

  async removeProtectedResource(organizationId: string, id: string, userRole: string): Promise<void> {
    if (userRole !== 'ADMIN') throw new ForbiddenException('Only admins can remove resource protection');
    const existing = await this.prisma.protectedResource.findFirst({ where: { id, organizationId } });
    if (!existing) throw new NotFoundException('Protected resource not found');
    await this.prisma.protectedResource.delete({ where: { id } });
  }

  async listProtectedResources(organizationId: string) {
    return this.prisma.protectedResource.findMany({
      where: { organizationId },
      orderBy: { protectedAt: 'desc' },
    });
  }

  // ── Trust Layer: Scoring & Verdict ──────────────────────────────────────────

  calculateConfidenceScore(evidence: EvidenceData, isIrreversible: boolean): number {
    let score = 0;
    const idleDays = evidence.idleDays ?? 0;
    const cpu = evidence.avgCpuPercent ?? 100;

    score += idleDays >= 14 ? 30 : idleDays >= 7 ? 15 : 0;
    score += cpu < 0.5 ? 25 : cpu < 5 ? 12 : 0;
    score += !isIrreversible ? 20 : 0;
    score += !evidence.recentDeployment ? 15 : 0;
    score += !evidence.hasTraffic ? 10 : 0;

    return Math.min(100, score);
  }

  generateVerdict(evidence: EvidenceData, score: number, nameFlags: string[]): Verdict {
    // UNKNOWN: low usage but patterns suggest criticality
    if (nameFlags.length > 0) return 'UNKNOWN';

    // UNKNOWN: suspiciously idle — zero everything (might be waiting, not wasted)
    const allZero = !evidence.hasTraffic && (evidence.avgCpuPercent ?? 0) < 0.1 && (evidence.idleDays ?? 0) > 3;
    if (allZero && (evidence.idleDays ?? 0) < 7) return 'UNKNOWN';

    if (score >= 80) return 'SAFE';
    if (score >= 50) return 'REVIEW';
    return 'INVESTIGATE';
  }

  computeSeverity(evidence: EvidenceData): Severity {
    const daily = evidence.dailyWasteRate ?? 0;
    const monthly = evidence.estimatedWasteMonthly ?? 0;

    if (daily > 166 || evidence.anomalyDetected) return 'CRITICAL'; // >₹5k/month
    if (monthly >= 1000) return 'HIGH';
    return 'LOW';
  }

  generateEvidenceBullets(evidence: EvidenceData, isIrreversible: boolean): string[] {
    const bullets: string[] = [];
    if (evidence.idleDays !== undefined) bullets.push(`Last activity: ${evidence.idleDays} days ago`);
    if (evidence.avgCpuPercent !== undefined) bullets.push(`Average CPU: ${evidence.avgCpuPercent.toFixed(1)}% over 30 days`);
    if (evidence.hasTraffic === false) bullets.push('No load balancer traffic detected');
    if (!isIrreversible) bullets.push('Reversible — can be restarted in ~30 seconds');
    if (isIrreversible) bullets.push('⚠️ Irreversible action — cannot be undone');
    if (evidence.recentDeployment) bullets.push('⚠️ Deployment detected recently — verify this is not production');
    if (evidence.resourceNameFlags?.length) {
      bullets.push(`⚠️ Resource name suggests criticality (${evidence.resourceNameFlags.join(', ')}) — review before acting`);
    }
    return bullets;
  }
  generateReason(rec: Recommendation, evidence: EvidenceData): string {
    const idle = evidence.idleDays ? ` (Idle ${evidence.idleDays} days)` : '';
    const cpu = evidence.avgCpuPercent !== undefined ? ` (Avg CPU ${evidence.avgCpuPercent.toFixed(1)}%)` : '';
    const monthly = evidence.estimatedWasteMonthly?.toFixed(0) ?? '0';
    const daily = evidence.dailyWasteRate?.toFixed(0) ?? '0';

    const symbol = getCurrencySymbol((rec as any).cloudAccount.organization.currency);
    return `${rec.resourceType ?? 'Resource'} ${rec.resourceId ?? ''}${idle}${cpu}. Estimated waste: ${symbol}${monthly}/month (${symbol}${daily}/day).`;
  }

  private detectCriticalNameFlags(resourceId: string, resourceType: string, title: string): string[] {
    const combined = `${resourceId} ${resourceType} ${title}`.toLowerCase();
    return CRITICAL_NAME_PATTERNS.filter((p) => combined.includes(p));
  }

  private async findAndVerifyOwnership(id: string, organizationId: string) {
    const action = await this.prisma.cloudAction.findFirst({
      where: { id, cloudAccount: { organizationId } },
    });
    if (!action) throw new NotFoundException('Action not found');
    return action;
  }

  async executeActionInternal(id: string): Promise<void> {
    const claimed = await this.prisma.cloudAction.updateMany({
      where: { id, status: CloudActionStatus.APPROVED },
      data: { status: CloudActionStatus.EXECUTING },
    });

    if (claimed.count === 0) {
      const existing = await this.prisma.cloudAction.findUnique({
        where: { id },
        select: { status: true },
      });
      if (existing) {
        this.logger.warn(
          `Skipping execution for action ${id}; current status is ${existing.status}`,
        );
        return;
      }
      throw new NotFoundException('Action not found');
    }

    const action = await this.findById(id);

    try {
      const credentials = await this.cloudAccountsService.getDecryptedCredentials(
        action.cloudAccountId, 
        action.cloudAccount.organizationId
      );

      switch (action.cloudAccount.provider) {
        case 'AWS':
          await this.handleAwsAction(action, credentials);
          break;
        case 'GCP':
          await this.handleGcpAction(action, credentials);
          break;
        case 'AZURE':
          await this.handleAzureAction(action, credentials);
          break;
        case 'DIGITALOCEAN':
          await this.handleDoAction(action, credentials);
          break;
        default:
          throw new Error(`Unsupported provider: ${action.cloudAccount.provider}`);
      }

      await this.markExecuted(id);
    } catch (err) {
      await this.markFailed(id, (err as Error).message);
      throw err;
    }
  }

  async rollbackActionInternal(id: string): Promise<void> {
    const claimed = await this.prisma.cloudAction.updateMany({
      where: {
        id,
        status: CloudActionStatus.EXECUTED,
        rollbackAvailable: false,
        rolledBackAt: { not: null },
      },
      data: { status: CloudActionStatus.EXECUTING },
    });

    if (claimed.count === 0) {
      const existing = await this.prisma.cloudAction.findUnique({
        where: { id },
        select: { status: true, rollbackAvailable: true },
      });
      if (existing) {
        this.logger.warn(
          `Skipping rollback for action ${id}; current status is ${existing.status}`,
        );
        return;
      }
      throw new NotFoundException('Action not found');
    }

    const action = await this.findById(id);

    try {
      const credentials = await this.cloudAccountsService.getDecryptedCredentials(
        action.cloudAccountId, 
        action.cloudAccount.organizationId
      );

      switch (action.cloudAccount.provider) {
        case 'AWS':
          await this.handleAwsRollback(action, credentials);
          break;
        case 'GCP':
          await this.handleGcpRollback(action, credentials);
          break;
        case 'AZURE':
          await this.handleAzureRollback(action, credentials);
          break;
        case 'DIGITALOCEAN':
          await this.handleDoRollback(action, credentials);
          break;
        default:
          throw new Error(`Unsupported provider: ${action.cloudAccount.provider}`);
      }

      await this.prisma.cloudAction.update({
        where: { id },
        data: { status: CloudActionStatus.EXECUTED, rolledBackAt: new Date() },
      });
    } catch (err) {
      this.logger.error(`Rollback failed for action ${id}: ${(err as Error).message}`);
      await this.prisma.cloudAction.update({
        where: { id },
        data: { status: CloudActionStatus.FAILED, errorMessage: `Rollback failed: ${(err as Error).message}` },
      });
      throw err;
    }
  }

  private launchActionExecution(payload: ActionJobData): void {
    setImmediate(() => {
      const run = payload.isRollback
        ? this.rollbackActionInternal(payload.actionId)
        : this.executeActionInternal(payload.actionId);

      void run.catch((error) => {
        this.logger.error(
          `Background cloud action failed for ${payload.actionId}: ${(error as Error).message}`,
          (error as Error).stack,
        );
      });
    });
  }

  private async handleAwsAction(action: any, creds: any) {
    const region = action.region || 'us-east-1';
    switch (action.type) {
      case CloudActionType.STOP_EC2_INSTANCE:
        await this.awsActions.stopInstance(creds, action.resourceId, region);
        break;
      case CloudActionType.RELEASE_ELASTIC_IP:
        await this.awsActions.releaseElasticIp(creds, action.resourceId, region);
        break;
      case CloudActionType.DELETE_EBS_VOLUME:
        await this.awsActions.deleteVolume(creds, action.resourceId, region);
        break;
      case CloudActionType.DELETE_S3_BUCKET:
        await this.awsActions.deleteS3Bucket(creds, action.resourceId, region);
        break;
      case CloudActionType.DOWNSIZE_RDS_INSTANCE:
        // RDS downsizing logic usually needs target class from metadata
        const targetClass = (action.evidence as any)?.targetClass || 'db.t3.micro';
        await this.awsActions.downsizeRdsInstance(creds, action.resourceId, region, targetClass);
        break;
    }
  }

  private async handleAwsRollback(action: any, creds: any) {
    const region = action.region || 'us-east-1';
    switch (action.type) {
      case CloudActionType.STOP_EC2_INSTANCE:
        await this.awsActions.startInstance(creds, action.resourceId, region);
        break;
      case CloudActionType.DOWNSIZE_RDS_INSTANCE:
        const originalClass = (action.evidence as any)?.originalClass || 'db.t3.medium';
        await this.awsActions.resizeRdsInstance(creds, action.resourceId, region, originalClass);
        break;
    }
  }

  private async handleGcpAction(action: any, creds: any) {
    const zone = action.region || 'us-central1-a';
    switch (action.type) {
      case CloudActionType.STOP_GCP_COMPUTE:
        await this.gcpActions.stopComputeInstance(creds, action.resourceId, zone);
        break;
      case CloudActionType.RELEASE_GCP_STATIC_IP:
        await this.gcpActions.releaseStaticIp(creds, action.resourceId, action.region!);
        break;
      case CloudActionType.DELETE_GCS_DISK:
        await this.gcpActions.deleteComputeDisk(creds, action.resourceId, zone);
        break;
    }
  }

  private async handleGcpRollback(action: any, creds: any) {
    const zone = action.region || 'us-central1-a';
    if (action.type === CloudActionType.STOP_GCP_COMPUTE) {
      await this.gcpActions.startComputeInstance(creds, action.resourceId, zone);
    }
  }

  private async handleAzureAction(action: any, creds: any) {
    switch (action.type) {
      case CloudActionType.STOP_AZURE_VM:
        await this.azureActions.stopVm(creds, action.resourceId);
        break;
      case CloudActionType.DELETE_AZURE_DISK:
        await this.azureActions.deleteUnattachedDisk(creds, action.resourceId);
        break;
    }
  }

  private async handleAzureRollback(action: any, creds: any) {
    if (action.type === CloudActionType.STOP_AZURE_VM) {
      await this.azureActions.startVm(creds, action.resourceId);
    }
  }

  private async handleDoAction(action: any, creds: any) {
    switch (action.type) {
      case CloudActionType.STOP_DO_DROPLET:
        await this.doActions.powerOffDroplet(creds, action.resourceId);
        break;
      case CloudActionType.DELETE_DO_VOLUME:
        await this.doActions.deleteVolume(creds, action.resourceId);
        break;
    }
  }

  private async handleDoRollback(action: any, creds: any) {
    if (action.type === CloudActionType.STOP_DO_DROPLET) {
      await this.doActions.powerOnDroplet(creds, action.resourceId);
    }
  }

  private mapToActionType(rec: Recommendation, provider: CloudProvider): CloudActionType | null {
    const title = rec.title.toLowerCase();
    const rt = (rec.resourceType ?? '').toLowerCase();
    if (title.includes('elastic ip') || rt.includes('elastic ip')) return CloudActionType.RELEASE_ELASTIC_IP;
    if (title.includes('ebs') || rt.includes('ebs') || rt.includes('volume')) return CloudActionType.DELETE_EBS_VOLUME;
    if (title.includes('s3') || rt.includes('s3') || rt.includes('bucket')) return CloudActionType.DELETE_S3_BUCKET;
    if (title.includes('rds') || rt.includes('rds') || rt.includes('database')) return CloudActionType.DOWNSIZE_RDS_INSTANCE;
    if ((title.includes('gcs disk') || rt.includes('gcs disk') || rt.includes('persistent disk')) && provider === CloudProvider.GCP) return CloudActionType.DELETE_GCS_DISK;
    if ((title.includes('gcp') || title.includes('compute engine') || rt.includes('gce')) && provider === CloudProvider.GCP) return CloudActionType.STOP_GCP_COMPUTE;
    if ((title.includes('static ip') || rt.includes('static ip')) && provider === CloudProvider.GCP) return CloudActionType.RELEASE_GCP_STATIC_IP;
    if ((title.includes('snapshot') || rt.includes('snapshot')) && provider === CloudProvider.GCP) return CloudActionType.DELETE_GCP_SNAPSHOT;
    if ((title.includes('azure') || rt.includes('azure') || rt.includes('virtual machine')) && provider === CloudProvider.AZURE) return CloudActionType.STOP_AZURE_VM;
    if ((title.includes('managed disk') || rt.includes('managed disk')) && provider === CloudProvider.AZURE) return CloudActionType.DELETE_AZURE_DISK;
    if ((title.includes('resize vm') || rt.includes('resize vm')) && provider === CloudProvider.AZURE) return CloudActionType.RESIZE_AZURE_VM;
    if ((title.includes('droplet') || rt.includes('droplet')) && provider === CloudProvider.DIGITALOCEAN) return CloudActionType.STOP_DO_DROPLET;
    if ((title.includes('volume') || rt.includes('volume')) && provider === CloudProvider.DIGITALOCEAN) return CloudActionType.DELETE_DO_VOLUME;
    if ((title.includes('resize droplet') || rt.includes('resize droplet')) && provider === CloudProvider.DIGITALOCEAN) return CloudActionType.RESIZE_DO_DROPLET;
    if (title.includes('ec2') || rt.includes('ec2') || rt.includes('instance')) return CloudActionType.STOP_EC2_INSTANCE;
    return null;
  }
}
