import * as Joi from 'joi';

export const sendgridConfigSchema = Joi.object({
  SENDGRID_API_KEY: Joi.string().required(),
  SENDGRID_FROM_EMAIL: Joi.string().email().required(),
});

export const sendgridConfig = () => ({
  sendgrid: {
    apiKey: process.env['SENDGRID_API_KEY'],
    fromEmail: process.env['SENDGRID_FROM_EMAIL'],
  },
});
