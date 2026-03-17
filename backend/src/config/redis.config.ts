import * as Joi from 'joi';

export const redisConfigSchema = Joi.object({
  REDIS_URL: Joi.string().required(),
});

export const redisConfig = () => ({
  redis: {
    url: process.env['REDIS_URL'] ?? 'redis://localhost:6379',
  },
});
