import Joi from 'joi';

const money = Joi.string().pattern(/^\d{1,12}(?:\.\d{1,2})?$/);
const productionMail = (rule: Joi.StringSchema) => Joi.when('NODE_ENV', {
  is: 'production',
  then: rule.required(),
  otherwise: rule.allow(''),
});

export const environmentSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'test', 'production').default('development'),
  PORT: Joi.number().port().default(3000),
  DATABASE_URL: Joi.string().uri({ scheme: ['postgresql', 'postgres'] }).required(),
  REDIS_URL: Joi.string().uri({ scheme: ['redis', 'rediss'] }).required(),
  JWT_ACCESS_SECRET: Joi.string().min(32).invalid('replace-with-at-least-32-random-characters').required(),
  JWT_REFRESH_SECRET: Joi.string().min(32).required(),
  CORS_ORIGINS: Joi.string().allow('').default(''),
  ADMIN_EMAIL: Joi.string().email({ tlds: false }).trim().lowercase().required(),
  LOCAL_COUNTRY_CODE: Joi.string().pattern(/^[A-Z]{2}$/).default('SY'),
  LOCAL_SHIPPING_COST: money.default('0.00'),
  INTERNATIONAL_SHIPPING_COST: money.default('0.00'),
  MAIL_ENDPOINT: productionMail(Joi.string().uri({ scheme: ['https'] })),
  MAIL_TOKEN: productionMail(Joi.string().min(16)),
  MAIL_FROM: productionMail(Joi.string().email({ tlds: false })),
  CLOUDINARY_CLOUD_NAME: Joi.string().required(),
  CLOUDINARY_API_KEY: Joi.string().required(),
  CLOUDINARY_API_SECRET: Joi.string().required(),
}).custom((env, helpers) => {
  if (env.MAIL_ENDPOINT && (!env.MAIL_TOKEN || !env.MAIL_FROM)) {
    return helpers.message({ 'any.custom': 'MAIL_TOKEN and MAIL_FROM are required when MAIL_ENDPOINT is configured' });
  }
  return env;
});

export function allowedOrigins(value: string): string[] {
  return value.split(',').map((origin) => origin.trim()).filter(Boolean).map((origin) => {
    const url = new URL(origin);
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== origin) {
      throw new Error('CORS_ORIGINS must contain HTTP(S) origins without paths or a trailing slash');
    }
    return url.origin;
  });
}
