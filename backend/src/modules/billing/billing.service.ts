import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { PlanTier, SubscriptionStatus } from '@flareo/shared';
import { PLAN_CONFIGS } from '@flareo/shared';
import Razorpay from 'razorpay';

@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);
  private readonly razorpay: Razorpay | null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {
    const keyId = this.configService.get<string>('razorpay.keyId', '');
    this.razorpay = keyId
      ? new Razorpay({ key_id: keyId, key_secret: this.configService.get<string>('razorpay.keySecret', '') })
      : null;
  }

  async createSubscription(organizationId: string, tier: PlanTier) {
    if (!this.razorpay) throw new BadRequestException('Billing is not configured');
    const planConfig = PLAN_CONFIGS[tier];
    const planId = this.getPlanId(tier);

    // Guard: prevent creating duplicate subscriptions
    const existingSub = await this.prisma.subscription.findUnique({
      where: { organizationId },
    });
    if (existingSub?.razorpaySubscriptionId && existingSub.status !== SubscriptionStatus.CANCELED) {
      if (existingSub.tier === tier) {
        throw new BadRequestException('You are already on this plan');
      }

      const paymentActivated = Boolean(existingSub.currentPeriodStart && existingSub.currentPeriodEnd);
      if (!paymentActivated) {
        // Subscription exists but billing hasn't started yet; allow replacing the pending subscription.
        try {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          await (this.razorpay.subscriptions.cancel as any)(existingSub.razorpaySubscriptionId, true);
        } catch (error) {
          this.logger.warn(
            `Failed to cancel pending subscription ${existingSub.razorpaySubscriptionId}: ${
              error instanceof Error ? error.message : String(error)
            }`,
          );
        }
      }

      if (paymentActivated) {
        throw new BadRequestException(
          'Downgrades and plan switches are available after contacting support at sales@flareo.in once billing is active.',
        );
      }

      this.logger.log(
        `Replacing pending subscription for org ${organizationId}: ${existingSub.tier} -> ${tier}`,
      );
    }

    // Ensure or create Razorpay customer
    let subscription = await this.prisma.subscription.findUnique({
      where: { organizationId },
    });

    let razorpayCustomerId = subscription?.razorpayCustomerId;

    if (!razorpayCustomerId) {
      const org = await this.prisma.organization.findUnique({
        where: { id: organizationId },
        include: {
          members: {
            where: { role: 'ADMIN' },
            include: { user: { select: { email: true, firstName: true, lastName: true } } },
            take: 1,
          },
        },
      });

      const admin = org?.members[0]?.user;

      const customer = await this.razorpay.customers.create({
        name: `${admin?.firstName ?? ''} ${admin?.lastName ?? ''}`.trim(),
        email: admin?.email ?? '',
        notes: { organizationId },
      });

      razorpayCustomerId = customer.id;
    }

    // Create Razorpay subscription
    const trialDays = planConfig.trialDays ?? 0;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rzpSubscription = await (this.razorpay.subscriptions.create as any)({
      plan_id: planId,
      customer_id: razorpayCustomerId,
      quantity: 1,
      total_count: 12, // 12 billing cycles (1 year)
      ...(trialDays > 0 ? { start_at: Math.floor((Date.now() + trialDays * 86400 * 1000) / 1000) } : {}),
      notes: { organizationId, tier },
    }) as { id: string };

    // Upsert subscription record
    const trialEndsAt = trialDays > 0 ? new Date(Date.now() + trialDays * 86400 * 1000) : undefined;
    const initialStatus = trialDays > 0 ? SubscriptionStatus.TRIALING : SubscriptionStatus.ACTIVE;
    subscription = await this.prisma.subscription.upsert({
      where: { organizationId },
      update: {
        razorpayCustomerId,
        razorpaySubscriptionId: rzpSubscription.id,
        razorpayPlanId: planId,
        tier,
        status: initialStatus,
        cloudAccountLimit: planConfig.cloudAccountLimit,
        seats: planConfig.seatLimit === -1 ? 9999 : planConfig.seatLimit,
        ...(trialEndsAt ? { trialEndsAt } : {}),
      },
      create: {
        organizationId,
        razorpayCustomerId,
        razorpaySubscriptionId: rzpSubscription.id,
        razorpayPlanId: planId,
        tier,
        cloudAccountLimit: planConfig.cloudAccountLimit,
        seats: planConfig.seatLimit === -1 ? 9999 : planConfig.seatLimit,
        ...(trialEndsAt ? { trialEndsAt } : {}),
      },
    });

    this.logger.log(
      `Subscription created: ${rzpSubscription.id} | org: ${organizationId} | tier: ${tier}`,
    );

    return {
      subscriptionId: rzpSubscription.id,
      keyId: this.configService.get<string>('razorpay.keyId'),
      tier,
      planConfig,
    };
  }

  async handleWebhookEvent(event: string, payload: Record<string, unknown>): Promise<void> {
    this.logger.log(`Razorpay webhook received: ${event}`);

    switch (event) {
      case 'subscription.activated':
        await this.handleSubscriptionActivated(payload);
        break;
      case 'subscription.charged':
        await this.handleSubscriptionCharged(payload);
        break;
      case 'subscription.cancelled':
        await this.handleSubscriptionCancelled(payload);
        break;
      case 'subscription.paused':
        await this.handleSubscriptionPaused(payload);
        break;
      case 'payment.failed':
        await this.handlePaymentFailed(payload);
        break;
      default:
        this.logger.debug(`Unhandled webhook event: ${event}`);
    }
  }

  async getSubscription(organizationId: string) {
    return this.prisma.subscription.findUnique({
      where: { organizationId },
    });
  }

  private async handleSubscriptionActivated(payload: Record<string, unknown>): Promise<void> {
    const sub = this.extractSubscription(payload);
    if (!sub?.id || !this.isNumber(sub.current_start) || !this.isNumber(sub.current_end)) {
      this.logger.warn('Skipping subscription.activated webhook due to invalid payload shape');
      return;
    }

    await this.prisma.subscription.updateMany({
      where: { razorpaySubscriptionId: sub.id },
      data: {
        status: SubscriptionStatus.ACTIVE,
        currentPeriodStart: new Date(sub.current_start * 1000),
        currentPeriodEnd: new Date(sub.current_end * 1000),
      },
    });
  }

  private async handleSubscriptionCharged(payload: Record<string, unknown>): Promise<void> {
    const sub = this.extractSubscription(payload);
    if (!sub?.id || !this.isNumber(sub.current_start) || !this.isNumber(sub.current_end)) {
      this.logger.warn('Skipping subscription.charged webhook due to invalid payload shape');
      return;
    }

    await this.prisma.subscription.updateMany({
      where: { razorpaySubscriptionId: sub.id },
      data: {
        status: SubscriptionStatus.ACTIVE,
        currentPeriodStart: new Date(sub.current_start * 1000),
        currentPeriodEnd: new Date(sub.current_end * 1000),
      },
    });
  }

  private async handleSubscriptionCancelled(payload: Record<string, unknown>): Promise<void> {
    const sub = this.extractSubscription(payload);
    if (!sub?.id) {
      this.logger.warn('Skipping subscription.cancelled webhook due to missing subscription id');
      return;
    }

    await this.prisma.subscription.updateMany({
      where: { razorpaySubscriptionId: sub.id },
      data: { status: SubscriptionStatus.CANCELED, cancelAtPeriodEnd: true },
    });
  }

  private async handleSubscriptionPaused(payload: Record<string, unknown>): Promise<void> {
    const sub = this.extractSubscription(payload);
    if (!sub?.id) {
      this.logger.warn('Skipping subscription.paused webhook due to missing subscription id');
      return;
    }

    await this.prisma.subscription.updateMany({
      where: { razorpaySubscriptionId: sub.id },
      data: { status: SubscriptionStatus.UNPAID },
    });
  }

  private async handlePaymentFailed(payload: Record<string, unknown>): Promise<void> {
    const subId = this.extractSubscription(payload)?.id
      ?? this.extractSubscriptionIdFromPayment(payload);

    if (!subId) {
      this.logger.warn('Skipping payment.failed webhook due to missing subscription id');
      return;
    }

    await this.prisma.subscription.updateMany({
      where: { razorpaySubscriptionId: subId },
      data: { status: SubscriptionStatus.PAST_DUE },
    });
  }

  private extractSubscription(payload: Record<string, unknown>): {
    id?: string;
    current_start?: number;
    current_end?: number;
  } | null {
    const sub = payload['subscription'];
    if (!sub || typeof sub !== 'object') return null;

    const subObj = sub as Record<string, unknown>;
    if (typeof subObj['id'] === 'string') {
      return {
        id: subObj['id'],
        current_start: this.toOptionalNumber(subObj['current_start']),
        current_end: this.toOptionalNumber(subObj['current_end']),
      };
    }

    const entity = subObj['entity'];
    if (!entity || typeof entity !== 'object') return null;
    const entityObj = entity as Record<string, unknown>;

    if (typeof entityObj['id'] !== 'string') return null;

    return {
      id: entityObj['id'],
      current_start: this.toOptionalNumber(entityObj['current_start']),
      current_end: this.toOptionalNumber(entityObj['current_end']),
    };
  }

  private extractSubscriptionIdFromPayment(payload: Record<string, unknown>): string | null {
    const payment = payload['payment'];
    if (!payment || typeof payment !== 'object') return null;

    const paymentObj = payment as Record<string, unknown>;
    const entity = paymentObj['entity'];
    if (!entity || typeof entity !== 'object') return null;

    const entityObj = entity as Record<string, unknown>;
    const subscriptionId = entityObj['subscription_id'];
    return typeof subscriptionId === 'string' ? subscriptionId : null;
  }

  private toOptionalNumber(value: unknown): number | undefined {
    return typeof value === 'number' ? value : undefined;
  }

  private isNumber(value: unknown): value is number {
    return typeof value === 'number' && Number.isFinite(value);
  }

  private getPlanId(tier: PlanTier): string {
    const ids: Record<PlanTier, string> = {
      [PlanTier.STARTER]: this.configService.get<string>('razorpay.plans.starter', ''),
      [PlanTier.PROFESSIONAL]: this.configService.get<string>('razorpay.plans.professional', ''),
      [PlanTier.ENTERPRISE]: this.configService.get<string>('razorpay.plans.enterprise', ''),
    };

    const planId = ids[tier];
    if (!planId) throw new BadRequestException(`Invalid plan tier: ${tier}`);
    return planId;
  }
}
