import { isEqual, isPlainObject, mapValues, pick } from "lodash-es";
import { NumberValue } from "@aws-sdk/lib-dynamodb";
import { BillingMode } from "@aws-sdk/client-dynamodb";
import { create as TableSchema } from "../schemas/table.joi";

/**
 * @param {object} Table
 *
 * @returns {object}
 */
export function constructSchema(Table) {
  const keys = Object.keys(TableSchema.describe().keys);
  const schema = pick(Table, keys);

  schema.BillingMode = Table.BillingModeSummary?.BillingMode || BillingMode.PROVISIONED;

  if (schema.BillingMode !== BillingMode.PAY_PER_REQUEST) {
    return schema;
  }

  delete schema.ProvisionedThroughput;

  if (schema.GlobalSecondaryIndexes) {
    schema.GlobalSecondaryIndexes.forEach((gsi) => delete gsi.ProvisionedThroughput);
  }

  return schema;
}

/**
 * Writes a number as its significant digits and an exponent, so that different notations can be compared.
 *
 * @param {string} value
 *
 * @returns {string}
 */
function normalizeNumber(value) {
  const [, sign, integer, fraction = "", exponent = "0"] = value.match(/^(-?)(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i);
  const digits = `${integer}${fraction}`.replace(/^0+/, "");
  const significant = digits.replace(/0+$/, "");

  if (!significant) return "0";

  return `${sign}${significant}e${Number(exponent) - fraction.length + digits.length - significant.length}`;
}

function isNumeric(value) {
  return ["string", "number"].includes(typeof value) && /^-?\d+(\.\d+)?(e[+-]?\d+)?$/i.test(value);
}

/**
 * DynamoDB numbers can have up to 38 digits. The ones that a JavaScript number cannot represent are kept as text.
 *
 * @param {string} value
 *
 * @returns {number|NumberValue}
 */
export function toNumber(value) {
  const number = Number(value);
  const isExact =
    Math.abs(number) <= Number.MAX_SAFE_INTEGER && normalizeNumber(String(value)) === normalizeNumber(String(number));

  return isExact ? number : new NumberValue(String(value));
}

/**
 * Converts an attribute value to JSON.
 *
 * - Sets become lists.
 * - Binary values become objects, such as { "0": 104, "1": 101 }.
 * - Numbers that JavaScript cannot represent become strings.
 *
 * https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.NamingRulesDataTypes.html#HowItWorks.DataTypes
 *
 * @param {any} value
 *
 * @returns {any}
 */
export function serialize(value) {
  if (value instanceof NumberValue) return value.toString();
  if (value instanceof Uint8Array) return { ...value };
  if (value instanceof Set) return Array.from(value, serialize);
  if (Array.isArray(value)) return value.map(serialize);
  if (value !== null && typeof value === "object") return mapValues(value, serialize);

  return value;
}

/**
 * Finds the stored value that an edited one comes from, when it is not at its original place.
 */
function takeMatch(candidates, edited) {
  const index = candidates.findIndex((candidate) => isEqual(serialize(candidate), edited));

  return index === -1 ? undefined : candidates.splice(index, 1)[0];
}

function deserializeSet(source, value) {
  const [member] = source;

  if (typeof member === "string") {
    if (value.every((item) => typeof item === "string")) return new Set(value);
    throw new Error("A string set can only contain strings.");
  }

  if (member instanceof Uint8Array) {
    if (value.every(isBinaryLikeObject)) return new Set(value.map(toBinary));
    throw new Error("A binary set can only contain binary values.");
  }

  if (value.every(isNumeric)) return new Set(value.map(toNumber));
  throw new Error("A number set can only contain numbers.");
}

function deserializeList(source, value) {
  // Items can be added, removed or moved. So look for the unchanged ones first, and use the position for the others.
  const isUnchanged = value.map((item, index) => index < source.length && isEqual(serialize(source[index]), item));
  const moved = source.filter((_item, index) => !isUnchanged[index]);

  return value.map((item, index) =>
    isUnchanged[index] ? source[index] : (takeMatch(moved, item) ?? deserialize(source[index], item)),
  );
}

function deserializeMap(source, value) {
  const removed = Object.keys(source)
    .filter((key) => !Object.hasOwn(value, key))
    .map((key) => source[key]);

  return mapValues(value, (item, key) =>
    // A new attribute can be a renamed one.
    Object.hasOwn(source, key) ? deserialize(source[key], item) : (takeMatch(removed, item) ?? item),
  );
}

/**
 * Converts edited JSON back to attribute values. JSON does not have all the types of DynamoDB, so they are taken from
 * the stored value.
 *
 * @param {any} source the stored value
 * @param {any} value the edited JSON
 *
 * @returns {any}
 */
export function deserialize(source, value) {
  if (isEqual(serialize(source), value)) return source;

  if (source instanceof NumberValue) return isNumeric(value) ? toNumber(value) : value;
  if (source instanceof Uint8Array) return isBinaryLikeObject(value) ? toBinary(value) : value;
  if (source instanceof Set) return Array.isArray(value) ? deserializeSet(source, value) : value;
  if (Array.isArray(source)) return Array.isArray(value) ? deserializeList(source, value) : value;
  if (isPlainObject(source)) return isPlainObject(value) ? deserializeMap(source, value) : value;

  return value;
}

/**
 * The SDK takes the type of a set from its first member, and rejects sets that mix numbers and number values.
 *
 * @param {any} value
 *
 * @returns {any}
 */
export function normalizeNumberSets(value) {
  if (value instanceof Set && Array.from(value).some((member) => member instanceof NumberValue)) {
    return new Set(Array.from(value, (member) => new NumberValue(member.toString())));
  }

  if (Array.isArray(value)) return value.map(normalizeNumberSets);
  if (isPlainObject(value)) return mapValues(value, normalizeNumberSets);

  return value;
}

/**
 * The key to continue from is sent to the client and back. The types that JSON does not have are written as DynamoDB
 * JSON. Keys can only be strings, numbers and binary values, so an object cannot mean anything else.
 *
 * @param {object|undefined} key
 *
 * @returns {object|undefined}
 */
export function serializeStartKey(key) {
  if (!key) return key;

  return mapValues(key, (value) => {
    if (value instanceof NumberValue) return { N: value.toString() };
    if (value instanceof Uint8Array) return { B: Buffer.from(value).toString("base64") };

    return value;
  });
}

/**
 * @param {object|undefined} key
 *
 * @returns {object|undefined}
 */
export function deserializeStartKey(key) {
  if (!key) return key;

  return mapValues(key, (value) => {
    if (isNumeric(value?.N)) return toNumber(value.N);
    if (typeof value?.B === "string") return toBinary(value.B);

    return isBinaryLikeObject(value) ? toBinary(value) : value;
  });
}

function isBinaryLikeObject(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }

  const keys = Object.keys(value);

  if (keys.length === 0) {
    return false;
  }

  return keys.every((key) => /^\d+$/.test(key) && Number.isInteger(value[key]) && value[key] >= 0 && value[key] <= 255);
}

function toBinary(value) {
  if (value instanceof Uint8Array) {
    return value;
  }

  if (typeof Buffer !== "undefined" && Buffer.isBuffer(value)) {
    return new Uint8Array(value);
  }

  if (typeof value === "string") {
    return new Uint8Array(Buffer.from(value, "base64"));
  }

  if (isBinaryLikeObject(value)) {
    const bytes = Object.keys(value)
      .map(Number)
      .sort((a, b) => a - b)
      .map((index) => value[String(index)]);

    return new Uint8Array(bytes);
  }

  return value;
}

export function normalizeKeys(keys = {}, attributeDefinitions = []) {
  const output = { ...keys };

  attributeDefinitions.forEach(({ AttributeName, AttributeType }) => {
    if (!Object.hasOwn(output, AttributeName)) {
      return;
    }

    if (AttributeType === "B") {
      output[AttributeName] = toBinary(output[AttributeName]);
    }

    if (AttributeType === "N" && isNumeric(output[AttributeName])) {
      output[AttributeName] = toNumber(output[AttributeName]);
    }
  });

  return output;
}
