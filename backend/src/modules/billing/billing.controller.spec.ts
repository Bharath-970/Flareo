import * as crypto from 'crypto';
import { describe, expect, it, jest } from '@jest/globals';
import { BillingController } from './billing.controller';

describe('BillingController', () => {
  const webhookSecret = 'test-secret';

  const buildSignature = (rawBody: Buffer) =>
    crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');

  it('skips duplicate processing when another worker acquires the idempotency lock', async () => {
    const billingService = {
      handleWebhookEvent: jest.fn(),
    } as any;
    const prisma = {} as any;
    const redis = {
      get: jest.fn(async () => null),
      setIfNotExists: jest.fn(async () => false),
      set: jest.fn(),
      del: jest.fn(),
    } as any;
    const configService = {
      get: jest.fn().mockReturnValue(webhookSecret),
    } as any;

    const controller = new BillingController(
      billingService,
      prisma,
      redis,
      configService,
    );

    const body = { id: 'evt_123', event: 'subscription.updated' };
    const rawBody = Buffer.from(JSON.stringify(body));

    const result = await controller.handleWebhook(
      { rawBody, body } as any,
      buildSignature(rawBody),
      'subscription.updated',
    );

    expect(result).toEqual({ received: true, skipped: true });
    expect(redis.setIfNotExists).toHaveBeenCalledWith(
      'webhook:rzp:evt_123',
      'PROCESSING',
      172800,
    );
    expect(billingService.handleWebhookEvent).not.toHaveBeenCalled();
  });
});
