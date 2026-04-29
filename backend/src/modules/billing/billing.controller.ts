import { Body, Controller, Get, Headers, HttpCode, HttpStatus, Logger, Post, RawBodyRequest, Req, UnauthorizedException } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import * as crypto from 'crypto';
import { BillingService } from './billing.service';
import { RedisService } from '../../redis/redis.service';
import { PrismaService } from '../../prisma/prisma.service';
import { CurrentUser, JwtUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { IsEnum } from 'class-validator';
import { PlanTier } from '@flareo/shared';

class CreateSubscriptionDto {
  @IsEnum(PlanTier)
  tier!: PlanTier;
}

@Controller('billing')
export class BillingController {
  private readonly logger = new Logger(BillingController.name);

  constructor(
    private readonly billingService: BillingService,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly configService: ConfigService,
  ) { }

  @Post('subscribe')
  async createSubscription(
    @Body() dto: CreateSubscriptionDto,
    @CurrentUser() user: JwtUser,
  ) {
    return this.billingService.createSubscription(user.organizationId, dto.tier);
  }

  @Get('subscription')
  async getSubscription(@CurrentUser() user: JwtUser) {
    return this.billingService.getSubscription(user.organizationId);
  }

  @Public()
  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 60000, limit: 60 } })
  async handleWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-razorpay-signature') signature: string,
    @Headers('x-razorpay-event') event: string,
  ) {
    // CRITICAL: Verify webhook signature BEFORE processing
    this.verifyWebhookSignature(req.rawBody ?? Buffer.alloc(0), signature);

    const payload = req.body as Record<string, unknown>;
    const eventType = event || (payload['event'] as string);
    const eventId = (payload['id'] as string | undefined);
    if (!eventId) {
      this.logger.warn('Webhook event missing ID — rejecting');
      return { received: false };
    }

    // Idempotency: use two-phase lock to handle crash recovery
    const idempotencyKey = `webhook:rzp:${eventId}`;
    const lockValue = await this.redis.get(idempotencyKey);
    if (lockValue === 'DONE') {
      return { received: true, skipped: true };
    }
    if (lockValue === 'PROCESSING') {
      // Event is already being processed — accept to prevent duplicate delivery
      return { received: true, skipped: true };
    }

    const claimed = await this.redis.setIfNotExists(
      idempotencyKey,
      'PROCESSING',
      172800,
    );
    if (!claimed) {
      return { received: true, skipped: true };
    }

    try {
      const nestedPayload = payload['payload'];
      const normalizedPayload = (
        nestedPayload && typeof nestedPayload === 'object'
          ? nestedPayload
          : payload
      ) as Record<string, unknown>;

      await this.billingService.handleWebhookEvent(eventType, normalizedPayload);
      await this.redis.set(idempotencyKey, 'DONE', 172800);
    } catch (err) {
      // On failure, delete the key so the next retry can reprocess
      await this.redis.del(idempotencyKey);
      throw err;
    }

    return { received: true };
  }

  private verifyWebhookSignature(rawBody: Buffer, signature: string): void {
    const webhookSecret = this.configService.get<string>('razorpay.webhookSecret');
    if (!webhookSecret) throw new UnauthorizedException('Webhook secret not configured');

    const expectedSignature = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');

    // Use timing-safe comparison to prevent timing attacks
    const expected = Buffer.from(expectedSignature, 'hex');
    const received = Buffer.from(signature ?? '', 'hex');
    const signaturesMatch =
      expected.length === received.length &&
      crypto.timingSafeEqual(expected, received);

    if (!signaturesMatch) {
      throw new UnauthorizedException('Invalid webhook signature');
    }
  }
}
