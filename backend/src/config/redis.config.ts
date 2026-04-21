import { registerAs } from '@nestjs/config';
import * as Joi from 'joi';

export const redisConfig = registerAs('redis', () => ({
  url: process.env['REDIS_URL'],
}));

export const redisConfigSchema = {
  REDIS_URL: Joi.string().required(),
};
