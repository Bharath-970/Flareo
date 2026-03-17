import * as Joi from 'joi';

export const appConfigSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: Joi.number().default(3000),
  API_BASE_URL: Joi.string().uri().required(),
  FRONTEND_URL: Joi.string().uri().required(),
  LOG_LEVEL: Joi.string()
    .valid('error', 'warn', 'info', 'debug', 'verbose')
    .default('info'),
});

export const appConfig = () => ({
  nodeEnv: process.env['NODE_ENV'] ?? 'development',
  port: parseInt(process.env['PORT'] ?? '3000', 10),
  apiBaseUrl: process.env['API_BASE_URL'],
  frontendUrl: process.env['FRONTEND_URL'],
  logLevel: process.env['LOG_LEVEL'] ?? 'info',
});
