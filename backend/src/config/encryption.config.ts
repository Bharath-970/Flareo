import * as Joi from 'joi';

export const encryptionConfigSchema = Joi.object({
  ENCRYPTION_KEY: Joi.string().min(32).required(),
});

export const encryptionConfig = () => ({
  encryption: {
    key: process.env['ENCRYPTION_KEY'],
    algorithm: 'aes-256-gcm',
  },
});
