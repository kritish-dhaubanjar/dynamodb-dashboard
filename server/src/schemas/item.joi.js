import Joi from "joi";
import { OPERATIONS } from "../constants/dynamodb";

export const scan = Joi.object({
  Limit: Joi.number().greater(0).required(),
  //
  IndexName: Joi.string().optional(),
  ExclusiveStartKey: Joi.any().optional(),
  FilterExpression: Joi.string().optional(),
  ExpressionAttributeNames: Joi.object().when("FilterExpression", {
    is: Joi.exist(),
    then: Joi.required(),
    otherwise: Joi.forbidden(),
  }),
  ExpressionAttributeValues: Joi.object().optional(), // attribute_exists(#tag)
});

export const query = Joi.object({
  Limit: Joi.number().greater(0).required(),
  KeyConditionExpression: Joi.string().required(),
  ExpressionAttributeNames: Joi.object().required(),
  ExpressionAttributeValues: Joi.object().optional(), // attribute_exists(#tag)
  //
  IndexName: Joi.string().optional(),
  ExclusiveStartKey: Joi.any().optional(),
  FilterExpression: Joi.string().optional(),
  ScanIndexForward: Joi.boolean().optional(),
});

export const count = Joi.alternatives().try(
  scan.keys({ Limit: Joi.forbidden(), ExclusiveStartKey: Joi.forbidden() }),
  query.keys({ Limit: Joi.forbidden(), ExclusiveStartKey: Joi.forbidden() }),
);

// https://docs.aws.amazon.com/amazondynamodb/latest/APIReference/API_Scan.html
const scanParams = Joi.object({
  IndexName: Joi.string(),
  Limit: Joi.number().integer().greater(0),
  Select: Joi.string(),
  Segment: Joi.number(),
  TotalSegments: Joi.number(),
  ConsistentRead: Joi.boolean(),
  ExclusiveStartKey: Joi.object(),
  FilterExpression: Joi.string(),
  ProjectionExpression: Joi.string(),
  ExpressionAttributeNames: Joi.object(),
  ExpressionAttributeValues: Joi.object(),
  ReturnConsumedCapacity: Joi.string(),
});

// https://docs.aws.amazon.com/amazondynamodb/latest/APIReference/API_Query.html
const queryParams = scanParams.keys({
  Segment: Joi.forbidden(),
  TotalSegments: Joi.forbidden(),
  KeyConditionExpression: Joi.string().required(),
  ScanIndexForward: Joi.boolean(),
});

export const execute = Joi.object({
  operation: Joi.string()
    .valid(...Object.values(OPERATIONS))
    .required(),
  params: Joi.when("operation", { is: OPERATIONS.QUERY, then: queryParams, otherwise: scanParams }).required(),
});

export const destroy = Joi.array()
  .items(
    Joi.object({
      DeleteRequest: Joi.object({
        Key: Joi.object().required(),
      }).required(),
    }),
  )
  .min(1);
