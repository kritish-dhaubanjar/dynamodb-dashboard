import Joi from "joi";
import { AWSCredentialsSchema } from "./common/credentials.common.joi";

export const all = Joi.object({
  credentials: AWSCredentialsSchema,
});

export const connection = Joi.object({
  name: Joi.string().trim().max(100).required(),
  credentials: AWSCredentialsSchema.required(),
});

export const restore = Joi.object({
  credentials: AWSCredentialsSchema,
  isSchemaOnly: Joi.bool().required(),
  tables: Joi.array().items(
    Joi.object({
      source: Joi.string().required(),
      target: Joi.string().required(),
    }),
  ),
});
