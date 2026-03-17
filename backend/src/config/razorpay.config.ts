import * as Joi from 'joi';

export const razorpayConfigSchema = Joi.object({
  RAZORPAY_KEY_ID: Joi.string().required(),
  RAZORPAY_KEY_SECRET: Joi.string().required(),
  RAZORPAY_WEBHOOK_SECRET: Joi.string().required(),
  RAZORPAY_PLAN_STARTER_ID: Joi.string().required(),
  RAZORPAY_PLAN_PROFESSIONAL_ID: Joi.string().required(),
  RAZORPAY_PLAN_ENTERPRISE_ID: Joi.string().required(),
});

export const razorpayConfig = () => ({
  razorpay: {
    keyId: process.env['RAZORPAY_KEY_ID'],
    keySecret: process.env['RAZORPAY_KEY_SECRET'],
    webhookSecret: process.env['RAZORPAY_WEBHOOK_SECRET'],
    plans: {
      starter: process.env['RAZORPAY_PLAN_STARTER_ID'],
      professional: process.env['RAZORPAY_PLAN_PROFESSIONAL_ID'],
      enterprise: process.env['RAZORPAY_PLAN_ENTERPRISE_ID'],
    },
  },
});
