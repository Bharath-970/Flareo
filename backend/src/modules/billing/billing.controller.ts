import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  RawBodyRequest,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import * as crypto from 'crypto';
import { BillingService } from './billing.service';
import { RedisService } from '../../redis/redis.service';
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
  constructor(
    private readonly billingService: BillingService,
    private readonly configService: ConfigService,
    private readonly redis: RedisService,
  ) {}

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

    const payload   = req.body as Record<string, unknown>;
    const eventType = event || (payload['event'] as string);
    const eventId   = (payload['id'] as string | undefined) ?? `${eventType}:${Date.now()}`;

    // Idempotency: skip duplicate webhook deliveries (Razorpay retries on 5xx)
    const idempotencyKey = `webhook:rzp:${eventId}`;
    const acquiredLock = await this.redis.setnx(idempotencyKey, '1', 172800);
    if (!acquiredLock) {
      return { received: true, skipped: true }; // Atomic lock failure = duplicate execution
    }

    await this.billingService.handleWebhookEvent(eventType, payload['payload'] as Record<string, unknown>);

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
