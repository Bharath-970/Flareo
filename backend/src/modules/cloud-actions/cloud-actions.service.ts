import { Injectable, Logger, NotFoundException, ForbiddenException } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../../prisma/prisma.service';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { CloudActionStatus, CloudActionType, NotificationType } from '@flareo/shared';
import Decimal from 'decimal.js';
import { addDays } from 'date-fns';
import { Recommendation } from '@prisma/client';

export const CLOUD_ACTIONS_QUEUE = 'cloud-actions';

@Injectable()
export class CloudActionsService {
  private readonly logger = new Logger(CloudActionsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(CLOUD_ACTIONS_QUEUE) private readonly queue: Queue,
  ) {}

  // ── Event listener: triggered when recommendations.service emits idle rec ──
  @OnEvent('recommendation.idle.created')
  async handleIdleRecommendation(payload: { recommendation: Recommendation }): Promise<void> {
    await this.createPendingActionsForRecommendation(payload.recommendation);
  }

  async createPendingActionsForRecommendation(rec: Recommendation): Promise<void> {
    if (!rec.resourceId) return;

    const actionType = this.mapToActionType(rec);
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

    const isIrreversible = [CloudActionType.DELETE_EBS_VOLUME, CloudActionType.DELETE_GCS_DISK].includes(actionType);

    await this.prisma.cloudAction.create({
      data: {
        cloudAccountId: rec.cloudAccountId,
        recommendationId: rec.id,
        type: actionType,
        resourceId: rec.resourceId,
        resourceType: rec.resourceType ?? rec.title,
        region: rec.region ?? undefined,
        isIrreversible,
        estimatedSavings: rec.estimatedMonthlySavings,
      },
    });

    // Create in-app notification for the org
    const account = await this.prisma.cloudAccount.findUnique({
      where: { id: rec.cloudAccountId },
      select: { organizationId: true },
    });
    if (account) {
      await this.createInAppNotification(
        account.organizationId,
        NotificationType.CLOUD_ACTION_PENDING,
        `Action available: ${rec.title}`,
        `Estimated savings: $${parseFloat(rec.estimatedMonthlySavings.toString()).toFixed(2)}/month. Review and approve in Actions.`,
        undefined,
      );
    }

    this.logger.log(`Created pending ${actionType} action for resource ${rec.resourceId}`);
  }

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
        cloudAccount: { select: { name: true, provider: true } },
        recommendation: { select: { title: true, description: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getStats(organizationId: string) {
    const accounts = await this.prisma.cloudAccount.findMany({
      where: { organizationId, isActive: true },
      select: { id: true },
    });
    const ids = accounts.map((a) => a.id);

    const [pending, executed, savingsResult] = await Promise.all([
      this.prisma.cloudAction.count({ where: { cloudAccountId: { in: ids }, status: CloudActionStatus.PENDING } }),
      this.prisma.cloudAction.count({ where: { cloudAccountId: { in: ids }, status: CloudActionStatus.EXECUTED } }),
      this.prisma.cloudAction.aggregate({
        where: { cloudAccountId: { in: ids }, status: CloudActionStatus.EXECUTED },
        _sum: { estimatedSavings: true },
      }),
    ]);

    return {
      pending,
      executed,
      totalSavingsRealized: parseFloat((savingsResult._sum.estimatedSavings ?? new Decimal(0)).toString()),
    };
  }

  async approve(id: string, organizationId: string, userId: string): Promise<void> {
    const action = await this.findAndVerifyOwnership(id, organizationId);

    if (action.status !== CloudActionStatus.PENDING && action.status !== CloudActionStatus.SNOOZED) {
      throw new ForbiddenException('Action is not in a pending state');
    }

    await this.prisma.cloudAction.update({
      where: { id },
      data: {
        status: CloudActionStatus.APPROVED,
        approvedBy: userId,
        approvedAt: new Date(),
      },
    });

    await this.queue.add({ actionId: id }, { attempts: 3, backoff: { type: 'exponential', delay: 5000 } });
    this.logger.log(`Action ${id} approved by ${userId}, queued for execution`);
  }

  async ignore(id: string, organizationId: string): Promise<void> {
    await this.findAndVerifyOwnership(id, organizationId);
    await this.prisma.cloudAction.update({ where: { id }, data: { status: CloudActionStatus.IGNORED } });
  }

  async snooze(id: string, organizationId: string, days: number): Promise<void> {
    await this.findAndVerifyOwnership(id, organizationId);
    await this.prisma.cloudAction.update({
      where: { id },
      data: { snoozedUntil: addDays(new Date(), days) },
    });
  }

  async markExecuted(id: string): Promise<void> {
    await this.prisma.cloudAction.update({
      where: { id },
      data: { status: CloudActionStatus.EXECUTED, executedAt: new Date() },
    });
  }

  async markFailed(id: string, error: string): Promise<void> {
    await this.prisma.cloudAction.update({
      where: { id },
      data: { status: CloudActionStatus.FAILED, errorMessage: error },
    });
  }

  async unSnoozeExpired(): Promise<void> {
    const result = await this.prisma.cloudAction.updateMany({
      where: { status: CloudActionStatus.SNOOZED, snoozedUntil: { lte: new Date() } },
      data: { status: CloudActionStatus.PENDING, snoozedUntil: null },
    });
    if (result.count > 0) {
      this.logger.log(`Un-snoozed ${result.count} expired actions`);
    }
  }

  async findById(id: string) {
    const action = await this.prisma.cloudAction.findUnique({
      where: { id },
      include: { cloudAccount: { select: { provider: true, organizationId: true } } },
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

  private async findAndVerifyOwnership(id: string, organizationId: string) {
    const action = await this.prisma.cloudAction.findFirst({
      where: { id, cloudAccount: { organizationId } },
    });
    if (!action) throw new NotFoundException('Action not found');
    return action;
  }

  private mapToActionType(rec: Recommendation): CloudActionType | null {
    const title = rec.title.toLowerCase();
    const rt = (rec.resourceType ?? '').toLowerCase();
    if (title.includes('elastic ip') || rt.includes('elastic ip')) return CloudActionType.RELEASE_ELASTIC_IP;
    if (title.includes('ebs') || rt.includes('volume')) return CloudActionType.DELETE_EBS_VOLUME;
    if (title.includes('gcp') || title.includes('compute engine')) return CloudActionType.STOP_GCP_COMPUTE;
    if (title.includes('ec2') || rt.includes('ec2')) return CloudActionType.STOP_EC2_INSTANCE;
    // Default for generic idle resources detected via AWS-like patterns
    return CloudActionType.STOP_EC2_INSTANCE;
  }
}
