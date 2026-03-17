import * as Joi from 'joi';

export const databaseConfigSchema = Joi.object({
  DATABASE_URL: Joi.string().required(),
  DATABASE_POOL_MIN: Joi.number().default(5),
  DATABASE_POOL_MAX: Joi.number().default(30),
  DATABASE_QUERY_TIMEOUT: Joi.number().default(20000),
});

export const databaseConfig = () => ({
  database: {
    url: process.env['DATABASE_URL'],
    poolMin: parseInt(process.env['DATABASE_POOL_MIN'] ?? '5', 10),
    poolMax: parseInt(process.env['DATABASE_POOL_MAX'] ?? '30', 10),
    queryTimeout: parseInt(process.env['DATABASE_QUERY_TIMEOUT'] ?? '20000', 10),
  },
});
