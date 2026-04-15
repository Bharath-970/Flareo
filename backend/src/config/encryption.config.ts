import * as Joi from 'joi';

export const encryptionConfigSchema = Joi.object({
  ENCRYPTION_KEY: Joi.string()
    .length(64)
    .pattern(/^[0-9a-fA-F]+$/)
    .required()
    .messages({
      'string.length': 'ENCRYPTION_KEY must be exactly 64 hex characters',
      'string.pattern.base': 'ENCRYPTION_KEY must contain only hex characters (0-9, a-f)',
    }),
});

export const encryptionConfig = () => ({
  encryption: {
    key: process.env['ENCRYPTION_KEY'],
    algorithm: 'aes-256-gcm',
  },
});
