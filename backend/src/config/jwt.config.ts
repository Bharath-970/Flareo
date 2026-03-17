import * as Joi from 'joi';

export const jwtConfigSchema = Joi.object({
  JWT_SECRET: Joi.string().min(32).required(),
  JWT_EXPIRY: Joi.number().default(3600),
  REFRESH_TOKEN_EXPIRY: Joi.number().default(604800),
});

export const jwtConfig = () => ({
  jwt: {
    secret: process.env['JWT_SECRET'],
    expiry: parseInt(process.env['JWT_EXPIRY'] ?? '3600', 10),
    refreshExpiry: parseInt(process.env['REFRESH_TOKEN_EXPIRY'] ?? '604800', 10),
  },
});
