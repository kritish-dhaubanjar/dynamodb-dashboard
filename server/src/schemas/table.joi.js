import Joi from "joi";
import {
  KeySchemaSchema,
  ProjectionSchema,
  StreamViewTypeSchema,
  AttributeDefinitionsSchema,
  ProvisionedThroughputSchema,
} from "./common/table.common.joi";

// https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/SQLtoNoSQL.CreateTable.html
// https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBMapper.DataTypes.html

// On-demand tables, and their indexes, do not have a capacity.
const CapacitySchema = Joi.when("/BillingMode", {
  is: "PAY_PER_REQUEST",
  then: Joi.forbidden(),
  otherwise: ProvisionedThroughputSchema,
});

export const create = Joi.object({
  TableName: Joi.string().required(),
  KeySchema: KeySchemaSchema,
  AttributeDefinitions: AttributeDefinitionsSchema,
  BillingMode: Joi.string().valid("PROVISIONED", "PAY_PER_REQUEST"),
  ProvisionedThroughput: CapacitySchema,
  GlobalSecondaryIndexes: Joi.array().items(
    Joi.object({
      IndexName: Joi.string().required(),
      KeySchema: KeySchemaSchema,
      Projection: ProjectionSchema,
      ProvisionedThroughput: CapacitySchema,
    }),
  ),
  LocalSecondaryIndexes: Joi.array().items(
    Joi.object({
      IndexName: Joi.string().required(),
      KeySchema: KeySchemaSchema,
      Projection: ProjectionSchema,
    }),
  ),
});

// https://docs.aws.amazon.com/amazondynamodb/latest/APIReference/API_UpdateTable.html#DDB-UpdateTable-request-AttributeDefinitions
export const update = Joi.object({
  AttributeDefinitions: AttributeDefinitionsSchema.optional(),
  GlobalSecondaryIndexUpdates: Joi.array().items(
    Joi.object({
      Create: Joi.object({
        IndexName: Joi.string().required(),
        Projection: ProjectionSchema,
        KeySchema: KeySchemaSchema,
        ProvisionedThroughput: ProvisionedThroughputSchema,
      }),
      Delete: Joi.object({ IndexName: Joi.string().required() }),
    }),
  ),
});

// https://docs.aws.amazon.com/amazondynamodb/latest/APIReference/API_UpdateTimeToLive.html
export const updateTimeToLive = Joi.object({
  TimeToLiveSpecification: Joi.object({
    Enabled: Joi.boolean().required(),
    AttributeName: Joi.when("Enabled", {
      is: true,
      then: Joi.required(),
      otherwise: Joi.required().allow(""),
    }),
  }).required(),
});

export const updateStreamSpecification = Joi.object({
  StreamSpecification: Joi.object({
    StreamEnabled: Joi.boolean().required(),
    StreamViewType: Joi.when("StreamEnabled", {
      is: true,
      then: StreamViewTypeSchema.required(),
      otherwise: Joi.forbidden(),
    }).required(),
  }),
});
